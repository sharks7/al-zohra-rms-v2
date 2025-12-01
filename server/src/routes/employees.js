const db = require('../config/db');
const { verifyToken, checkRole } = require('../middleware/auth');

// Get all employees
const getEmployees = async (req, res) => {
    try {
        let query = 'SELECT id, full_name, first_name, last_name, position, age, gender, phone_number, role, base_salary, status FROM employees ORDER BY full_name';
        
        const result = await db.query(query);
        
        // Filter based on role if needed
        let employees = result.rows;
        if (req.user.role === 'staff') {
            // Staff can see all employees but not salaries
            employees = employees.map(emp => ({
                ...emp,
                base_salary: null
            }));
        }
        
        res.json(employees);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// Create new employee (manager and owner only)
const createEmployee = async (req, res) => {
    try {
        const { full_name, first_name, last_name, position, age, gender, phone_number, base_salary, status } = req.body;
        
        if (!full_name || !position || !base_salary) {
            return res.status(400).json({ error: 'Full name, position, and salary are required' });
        }
        
        const result = await db.query(
            'INSERT INTO employees (full_name, first_name, last_name, position, age, gender, phone_number, base_salary, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id, full_name, first_name, last_name, position, age, gender, phone_number, base_salary, status',
            [full_name, first_name, last_name, position, age || null, gender || null, phone_number || null, base_salary, status || 'active']
        );
        
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// Update employee (manager and owner only)
const updateEmployee = async (req, res) => {
    try {
        const { id } = req.params;
        const { full_name, first_name, last_name, position, age, gender, phone_number, base_salary, status } = req.body;
        
        const result = await db.query(
            'UPDATE employees SET full_name = COALESCE($1, full_name), first_name = COALESCE($2, first_name), last_name = COALESCE($3, last_name), position = COALESCE($4, position), age = COALESCE($5, age), gender = COALESCE($6, gender), phone_number = COALESCE($7, phone_number), base_salary = COALESCE($8, base_salary), status = COALESCE($9, status) WHERE id = $10 RETURNING id, full_name, first_name, last_name, position, age, gender, phone_number, base_salary, status',
            [full_name || null, first_name || null, last_name || null, position || null, age || null, gender || null, phone_number || null, base_salary || null, status || null, id]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Employee not found' });
        }
        
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// Delete employee (owner only)
const deleteEmployee = async (req, res) => {
    try {
        const { id } = req.params;
        
        const result = await db.query('DELETE FROM employees WHERE id = $1 RETURNING id', [id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Employee not found' });
        }
        
        res.json({ success: true, message: 'Employee deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

module.exports = { getEmployees, createEmployee, updateEmployee, deleteEmployee };
