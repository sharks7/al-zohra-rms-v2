const express = require('express');
const cors = require('cors');
const db = require('./src/config/db');
const { verifyToken, checkRole } = require('./src/middleware/auth');
const authController = require('./src/routes/auth');
const employeesController = require('./src/routes/employees');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// --- AUTHENTICATION ROUTES ---
app.post('/api/auth/login', authController.login);
app.post('/api/auth/register', verifyToken, checkRole(['owner', 'manager']), authController.register);
app.get('/api/auth/me', verifyToken, authController.getCurrentUser);

// --- EMPLOYEE MANAGEMENT ROUTES ---
app.get('/api/employees', verifyToken, employeesController.getEmployees);
app.post('/api/employees', verifyToken, checkRole(['manager', 'owner']), employeesController.createEmployee);
app.put('/api/employees/:id', verifyToken, checkRole(['manager', 'owner']), employeesController.updateEmployee);
app.delete('/api/employees/:id', verifyToken, checkRole(['owner']), employeesController.deleteEmployee);

// --- POS ROUTES ---
app.get('/api/menu', verifyToken, async (req, res) => {
    const result = await db.query('SELECT * FROM menu_items ORDER BY category');
    res.json(result.rows);
});

app.post('/api/orders', verifyToken, async (req, res) => {
    const client = await db.query('BEGIN');
    try {
        const { items } = req.body;
        let totalRevenue = 0;
        let totalCOGS = 0;

        const jeRes = await db.query("INSERT INTO journal_entries (description) VALUES ('POS Sale') RETURNING id");
        const jeId = jeRes.rows[0].id;

        for (const item of items) {
            totalRevenue += item.price * item.qty;
            const recipeRes = await db.query(
                `SELECT r.inventory_item_id, r.quantity_required, i.unit_cost 
                 FROM recipe_ingredients r
                 JOIN inventory_items i ON r.inventory_item_id = i.id
                 WHERE r.menu_item_id = $1`, [item.id]
            );

            for (const ing of recipeRes.rows) {
                const qtyUsed = ing.quantity_required * item.qty;
                totalCOGS += qtyUsed * ing.unit_cost;
                await db.query("UPDATE inventory_items SET stock_qty = stock_qty - $1 WHERE id = $2", [qtyUsed, ing.inventory_item_id]);
            }
        }

        // Ledger: Debit Cash, Credit Revenue | Debit COGS, Credit Inventory
        await db.query("INSERT INTO ledger_lines (journal_entry_id, account_code, debit) VALUES ($1, 1000, $2)", [jeId, totalRevenue]);
        await db.query("INSERT INTO ledger_lines (journal_entry_id, account_code, credit) VALUES ($1, 4000, $2)", [jeId, totalRevenue]);
        await db.query("INSERT INTO ledger_lines (journal_entry_id, account_code, debit) VALUES ($1, 5000, $2)", [jeId, totalCOGS]);
        await db.query("INSERT INTO ledger_lines (journal_entry_id, account_code, credit) VALUES ($1, 1200, $2)", [jeId, totalCOGS]);

        await db.query('COMMIT');
        res.json({ success: true });
    } catch (e) {
        await db.query('ROLLBACK');
        res.status(500).json({ error: e.message });
    }
});

// --- HR & PAYROLL ROUTES ---

// Get Employees with active advance info
app.get('/api/employees-payroll', verifyToken, checkRole(['manager', 'owner']), async (req, res) => {
    const query = `
        SELECT e.*, COALESCE(SUM(sa.amount), 0) as active_advances
        FROM employees e
        LEFT JOIN salary_advances sa ON e.id = sa.employee_id AND sa.is_recovered = FALSE
        GROUP BY e.id
        ORDER BY e.full_name
    `;
    const result = await db.query(query);
    res.json(result.rows);
});

// Get all advances (with employee names)
app.get('/api/payroll/advances', verifyToken, async (req, res) => {
    const query = `
        SELECT sa.*, e.full_name as employee_name
        FROM salary_advances sa
        JOIN employees e ON sa.employee_id = e.id
        ORDER BY sa.created_at DESC
    `;
    try {
        const result = await db.query(query);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Give Advance
app.post('/api/payroll/advance', verifyToken, checkRole(['manager', 'owner']), async (req, res) => {
    const { employeeId, amount } = req.body;
    const client = await db.query('BEGIN');
    try {
        // 1. Record Advance Record
        await db.query("INSERT INTO salary_advances (employee_id, amount) VALUES ($1, $2)", [employeeId, amount]);

        // 2. Ledger: Credit Cash (Asset), Debit Advance Receivable (Asset)
        const jeRes = await db.query("INSERT INTO journal_entries (description) VALUES ('Salary Advance') RETURNING id");
        const jeId = jeRes.rows[0].id;

        // Debit Employee Advances (Account 1100) - We now own a claim against the employee
        await db.query("INSERT INTO ledger_lines (journal_entry_id, account_code, debit) VALUES ($1, 1100, $2)", [jeId, amount]);
        // Credit Cash (Account 1000) - Money leaves
        await db.query("INSERT INTO ledger_lines (journal_entry_id, account_code, credit) VALUES ($1, 1000, $2)", [jeId, amount]);

        await db.query('COMMIT');
        res.json({ success: true });
    } catch (e) {
        await db.query('ROLLBACK');
        res.status(500).json({ error: e.message });
    }
});

// Run Payroll
app.post('/api/payroll/run', verifyToken, checkRole(['manager', 'owner']), async (req, res) => {
    const { employeeId } = req.body;
    const client = await db.query('BEGIN');
    try {
        // Fetch Salary & Active Advances
        const empRes = await db.query("SELECT * FROM employees WHERE id = $1", [employeeId]);
        const advRes = await db.query("SELECT * FROM salary_advances WHERE employee_id = $1 AND is_recovered = FALSE", [employeeId]);
        
        const employee = empRes.rows[0];
        const baseSalary = parseFloat(employee.base_salary);
        
        let advanceDeduction = 0;
        const advanceIdsToClear = [];
        
        advRes.rows.forEach(adv => {
            advanceDeduction += parseFloat(adv.amount);
            advanceIdsToClear.push(adv.id);
        });

        // Simplified logic: If advance > salary, we take whole salary (real world is more complex)
        const netPay = baseSalary - advanceDeduction;

        if (netPay < 0) throw new Error("Advance exceeds salary. Manual intervention required.");

        // Mark advances as recovered
        if (advanceIdsToClear.length > 0) {
            await db.query("UPDATE salary_advances SET is_recovered = TRUE WHERE id = ANY($1::int[])", [advanceIdsToClear]);
        }

        // Ledger Entry
        const jeRes = await db.query("INSERT INTO journal_entries (description) VALUES ($1) RETURNING id", [`Payroll: ${employee.full_name}`]);
        const jeId = jeRes.rows[0].id;

        // 1. Debit Salary Expense (Full Amount)
        await db.query("INSERT INTO ledger_lines (journal_entry_id, account_code, debit) VALUES ($1, 6000, $2)", [jeId, baseSalary]);

        // 2. Credit Advance Receivable (Recovering the asset)
        if (advanceDeduction > 0) {
            await db.query("INSERT INTO ledger_lines (journal_entry_id, account_code, credit) VALUES ($1, 1100, $2)", [jeId, advanceDeduction]);
        }

        // 3. Credit Cash (Net Pay out of pocket)
        await db.query("INSERT INTO ledger_lines (journal_entry_id, account_code, credit) VALUES ($1, 1000, $2)", [jeId, netPay]);

        await db.query('COMMIT');
        res.json({ success: true, netPay, advanceDeduction, baseSalary });
    } catch (e) {
        await db.query('ROLLBACK');
        res.status(500).json({ error: e.message });
    }
});

// Get Monthly Payroll for all employees (with month/year filter)
app.get('/api/payroll/monthly', verifyToken, checkRole(['manager', 'owner']), async (req, res) => {
    const { month, year } = req.query;
    const currentDate = new Date();
    const queryMonth = month || currentDate.getMonth() + 1;
    const queryYear = year || currentDate.getFullYear();
    
    try {
        const query = `
            SELECT 
                e.id,
                e.full_name,
                e.position,
                e.base_salary,
                COALESCE(sh.days_worked, 0) as days_worked,
                COALESCE(sh.calculated_salary, e.base_salary) as calculated_salary,
                COALESCE(sh.advance_deduction, 0) as advance_deduction,
                COALESCE(sh.net_pay, e.base_salary) as net_pay,
                COALESCE(SUM(sa.amount), 0) as active_advances
            FROM employees e
            LEFT JOIN salary_history sh ON e.id = sh.employee_id AND sh.month = $1 AND sh.year = $2
            LEFT JOIN salary_advances sa ON e.id = sa.employee_id AND sa.is_recovered = FALSE
            WHERE e.status = 'active'
            GROUP BY e.id, sh.id
            ORDER BY e.full_name
        `;
        const result = await db.query(query, [queryMonth, queryYear]);
        res.json({ month: queryMonth, year: queryYear, data: result.rows });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- FINANCE ROUTES ---
app.get('/api/finance/pnl', verifyToken, checkRole(['manager', 'owner']), async (req, res) => {
    const { month, year } = req.query;
    const currentDate = new Date();
    const queryMonth = month ? parseInt(month) : currentDate.getMonth() + 1;
    const queryYear = year ? parseInt(year) : currentDate.getFullYear();
    
    try {
        // Get revenue for the month (from ledger entries created in this month/year)
        const revenueRes = await db.query(`
            SELECT COALESCE(SUM(credit) - SUM(debit), 0) as total 
            FROM ledger_lines l 
            JOIN chart_of_accounts c ON l.account_code = c.code 
            JOIN journal_entries je ON l.journal_entry_id = je.id
            WHERE c.type = 'Revenue' 
            AND EXTRACT(MONTH FROM je.transaction_date) = $1 
            AND EXTRACT(YEAR FROM je.transaction_date) = $2
        `, [queryMonth, queryYear]);
        
        // Get expenses for the month
        const expenseRes = await db.query(`
            SELECT COALESCE(SUM(debit) - SUM(credit), 0) as total 
            FROM ledger_lines l 
            JOIN chart_of_accounts c ON l.account_code = c.code 
            JOIN journal_entries je ON l.journal_entry_id = je.id
            WHERE c.type = 'Expense' 
            AND EXTRACT(MONTH FROM je.transaction_date) = $1 
            AND EXTRACT(YEAR FROM je.transaction_date) = $2
        `, [queryMonth, queryYear]);
        
        const revenue = parseFloat(revenueRes.rows[0].total || 0);
        const expenses = parseFloat(expenseRes.rows[0].total || 0);
        const profit = revenue - expenses;
        
        res.json({
            month: queryMonth,
            year: queryYear,
            revenue,
            expenses,
            profit
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/inventory', verifyToken, async (req, res) => {
    const result = await db.query('SELECT * FROM inventory_items');
    res.json(result.rows);
});

const PORT = 5000;
app.listen(PORT, () => console.log(`Backend on ${PORT}`));