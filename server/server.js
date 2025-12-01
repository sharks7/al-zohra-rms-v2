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

// Add menu item (Manager/Owner only)
app.post('/api/menu', verifyToken, checkRole(['manager', 'owner']), async (req, res) => {
    const { name, price, category } = req.body;
    
    if (!name || !price || !category) {
        return res.status(400).json({ error: 'Name, price, and category are required' });
    }
    
    if (parseFloat(price) <= 0) {
        return res.status(400).json({ error: 'Price must be greater than 0' });
    }
    
    try {
        const result = await db.query(
            'INSERT INTO menu_items (name, price, category) VALUES ($1, $2, $3) RETURNING *',
            [name, parseFloat(price), category]
        );
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Delete menu item (Owner only)
app.delete('/api/menu/:id', verifyToken, checkRole(['owner']), async (req, res) => {
    const { id } = req.params;
    
    try {
        // Delete recipe ingredients first (foreign key constraint)
        await db.query('DELETE FROM recipe_ingredients WHERE menu_item_id = $1', [id]);
        
        // Delete menu item
        const result = await db.query('DELETE FROM menu_items WHERE id = $1 RETURNING *', [id]);
        
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Menu item not found' });
        }
        
        res.json({ success: true, message: 'Menu item deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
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

// Delete advance (Owner only)
app.delete('/api/payroll/advances/:id', verifyToken, checkRole(['owner']), async (req, res) => {
    const { id } = req.params;
    
    try {
        const result = await db.query('DELETE FROM salary_advances WHERE id = $1 RETURNING *', [id]);
        
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Advance not found' });
        }
        
        res.json({ success: true, message: 'Advance deleted successfully' });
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

// --- TRANSACTION MANAGEMENT (Manual entries) ---

// Get all transactions for a period
app.get('/api/finance/transactions', verifyToken, checkRole(['manager', 'owner']), async (req, res) => {
    const { month, year } = req.query;
    const currentDate = new Date();
    const queryMonth = month ? parseInt(month) : currentDate.getMonth() + 1;
    const queryYear = year ? parseInt(year) : currentDate.getFullYear();
    
    try {
        const query = `
            SELECT je.id, je.description, je.transaction_date,
                   SUM(CASE WHEN ll.debit > 0 THEN ll.debit ELSE 0 END) as debit_total,
                   SUM(CASE WHEN ll.credit > 0 THEN ll.credit ELSE 0 END) as credit_total,
                   CASE 
                       WHEN c.type = 'Revenue' THEN 'Revenue'
                       WHEN c.type = 'Expense' THEN 'Expense'
                       ELSE c.type
                   END as transaction_type
            FROM journal_entries je
            LEFT JOIN ledger_lines ll ON je.id = ll.journal_entry_id
            LEFT JOIN chart_of_accounts c ON ll.account_code = c.code
            WHERE EXTRACT(MONTH FROM je.transaction_date) = $1 
            AND EXTRACT(YEAR FROM je.transaction_date) = $2
            GROUP BY je.id, je.description, je.transaction_date, c.type
            ORDER BY je.transaction_date DESC
        `;
        const result = await db.query(query, [queryMonth, queryYear]);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Add manual revenue entry (Manager/Owner only)
app.post('/api/finance/revenue', verifyToken, checkRole(['manager', 'owner']), async (req, res) => {
    const { description, amount } = req.body;
    
    if (!description || !amount || parseFloat(amount) <= 0) {
        return res.status(400).json({ error: 'Valid description and positive amount required' });
    }
    
    const client = await db.query('BEGIN');
    try {
        // Create journal entry
        const jeRes = await db.query(
            "INSERT INTO journal_entries (description) VALUES ($1) RETURNING id",
            [description]
        );
        const jeId = jeRes.rows[0].id;
        
        // Debit Cash (Account 1000)
        await db.query(
            "INSERT INTO ledger_lines (journal_entry_id, account_code, debit) VALUES ($1, 1000, $2)",
            [jeId, parseFloat(amount)]
        );
        
        // Credit Revenue (Account 4000)
        await db.query(
            "INSERT INTO ledger_lines (journal_entry_id, account_code, credit) VALUES ($1, 4000, $2)",
            [jeId, parseFloat(amount)]
        );
        
        await db.query('COMMIT');
        res.json({ success: true, message: 'Revenue entry added', jeId });
    } catch (err) {
        await db.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    }
});

// Add manual expense entry (Manager/Owner only)
app.post('/api/finance/expense', verifyToken, checkRole(['manager', 'owner']), async (req, res) => {
    const { description, amount } = req.body;
    
    if (!description || !amount || parseFloat(amount) <= 0) {
        return res.status(400).json({ error: 'Valid description and positive amount required' });
    }
    
    const client = await db.query('BEGIN');
    try {
        // Create journal entry
        const jeRes = await db.query(
            "INSERT INTO journal_entries (description) VALUES ($1) RETURNING id",
            [description]
        );
        const jeId = jeRes.rows[0].id;
        
        // Debit Expense (Account 6000)
        await db.query(
            "INSERT INTO ledger_lines (journal_entry_id, account_code, debit) VALUES ($1, 6000, $2)",
            [jeId, parseFloat(amount)]
        );
        
        // Credit Cash (Account 1000)
        await db.query(
            "INSERT INTO ledger_lines (journal_entry_id, account_code, credit) VALUES ($1, 1000, $2)",
            [jeId, parseFloat(amount)]
        );
        
        await db.query('COMMIT');
        res.json({ success: true, message: 'Expense entry added', jeId });
    } catch (err) {
        await db.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    }
});

// Delete transaction (Owner only)
app.delete('/api/finance/transaction/:id', verifyToken, checkRole(['owner']), async (req, res) => {
    const { id } = req.params;
    
    try {
        // Delete ledger lines first
        await db.query('DELETE FROM ledger_lines WHERE journal_entry_id = $1', [id]);
        
        // Delete journal entry
        const result = await db.query('DELETE FROM journal_entries WHERE id = $1 RETURNING *', [id]);
        
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Transaction not found' });
        }
        
        res.json({ success: true, message: 'Transaction deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get all inventory items
app.get('/api/inventory', verifyToken, async (req, res) => {
    try {
        const result = await db.query('SELECT * FROM inventory_items ORDER BY name');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Add inventory item (Manager/Owner only)
app.post('/api/inventory', verifyToken, checkRole(['manager', 'owner']), async (req, res) => {
    const { name, stock_qty, unit, unit_cost } = req.body;
    
    if (!name || stock_qty === undefined || !unit || unit_cost === undefined) {
        return res.status(400).json({ error: 'All fields are required' });
    }
    
    try {
        const result = await db.query(
            'INSERT INTO inventory_items (name, stock_qty, unit, unit_cost) VALUES ($1, $2, $3, $4) RETURNING *',
            [name, parseFloat(stock_qty), unit, parseFloat(unit_cost)]
        );
        res.json(result.rows[0]);
    } catch (err) {
        if (err.code === '23505') {
            res.status(400).json({ error: 'Item name already exists' });
        } else {
            res.status(500).json({ error: err.message });
        }
    }
});

// Update inventory item (Manager/Owner only)
app.put('/api/inventory/:id', verifyToken, checkRole(['manager', 'owner']), async (req, res) => {
    const { id } = req.params;
    const { name, stock_qty, unit, unit_cost } = req.body;
    
    if (!name || stock_qty === undefined || !unit || unit_cost === undefined) {
        return res.status(400).json({ error: 'All fields are required' });
    }
    
    try {
        const result = await db.query(
            'UPDATE inventory_items SET name = $1, stock_qty = $2, unit = $3, unit_cost = $4 WHERE id = $5 RETURNING *',
            [name, parseFloat(stock_qty), unit, parseFloat(unit_cost), id]
        );
        
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Item not found' });
        }
        
        res.json(result.rows[0]);
    } catch (err) {
        if (err.code === '23505') {
            res.status(400).json({ error: 'Item name already exists' });
        } else {
            res.status(500).json({ error: err.message });
        }
    }
});

// Delete inventory item (Owner only)
app.delete('/api/inventory/:id', verifyToken, checkRole(['owner']), async (req, res) => {
    const { id } = req.params;
    
    try {
        // Delete recipe ingredients first (foreign key constraint)
        await db.query('DELETE FROM recipe_ingredients WHERE inventory_item_id = $1', [id]);
        
        // Delete inventory item
        const result = await db.query('DELETE FROM inventory_items WHERE id = $1 RETURNING *', [id]);
        
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Item not found' });
        }
        
        res.json({ success: true, message: 'Item deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

const PORT = 5000;
app.listen(PORT, () => console.log(`Backend on ${PORT}`));