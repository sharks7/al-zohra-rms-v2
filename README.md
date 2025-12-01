# Al Zohra RMS v2 - Restaurant Management System

A comprehensive full-stack restaurant management system built with React, Node.js, and PostgreSQL. Al Zohra RMS provides complete solutions for POS operations, employee management, payroll processing, inventory tracking, and financial reporting.

## 🎯 Features

### Point of Sale (POS)
- Order creation with real-time menu display
- Multiple item categories (Biryani, Curry, Bread, Starters, South Indian, Beverages)
- Cart management with add/remove/clear operations
- Order confirmation and revenue tracking

### Employee Management
- Complete employee database with detailed profiles
- Fields: First Name, Last Name, Position, Age, Gender, Phone Number, Salary
- CRUD operations (Create, Read, Update, Delete)
- Active/Inactive status tracking
- Registration restricted to Owner role

### Payroll & Advances
- **Monthly Payroll Processing**: Track days worked, calculate monthly salaries
- **Salary Advances**: Issue advances to employees with recovery tracking
- **Active Advances**: View and manage outstanding advances
- Month/Year navigation for historical data
- Manager and Owner access only

### Inventory Management
- Track inventory items with stock quantities
- Unit cost and total value calculations
- Categories for different inventory types
- Real-time stock updates based on POS orders

### Financial Reporting
- Profit & Loss (P&L) statements with month/year filtering
- Revenue and expense tracking
- Monthly financial summaries
- Manager and Owner access

### Menu Management
- Add new menu items with price and category
- Delete menu items with confirmation
- Organize items by category
- Manager and Owner management capabilities

## 🔐 Role-Based Access Control (RBAC)

Three user roles with different permissions:

| Feature | Staff | Manager | Owner |
|---------|-------|---------|-------|
| POS Operations | ✅ | ✅ | ✅ |
| View Employees | ✅ | ✅ | ✅ |
| Manage Employees | ❌ | ✅ | ✅ |
| View Payroll | ❌ | ✅ | ✅ |
| Manage Menu | ❌ | ✅ | ✅ |
| Delete Menu | ❌ | ❌ | ✅ |
| Financial Reports | ❌ | ✅ | ✅ |

## 📋 Prerequisites

Before you begin, ensure you have the following installed:
- **Docker** and **Docker Compose** (v2.0+)
- **Git**
- **Node.js** (v16+) - if running without Docker
- **PostgreSQL** (v15+) - if running without Docker

## 🚀 Quick Start

### Using Docker Compose (Recommended)

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd al-zohra-rms-v2
   ```

2. **Start all services**
   ```bash
   docker-compose up -d
   ```

3. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000
   - Database: localhost:5432

4. **Login with default credentials**
   - **Owner Account**
     - Email: owner@alzohra.com
     - Password: owner123
   
   - **Manager Account**
     - Email: manager@alzohra.com
     - Password: manager123
   
   - **Staff Account**
     - Email: staff@alzohra.com
     - Password: staff123

### Manual Setup (Development)

#### Backend Setup
```bash
cd server
npm install
npm start
```

#### Database Setup
```bash
# Create PostgreSQL database and run initialization script
psql -U postgres -d alzohra_rms < database/init.sql
```

#### Frontend Setup
```bash
cd client
npm install
npm run dev
```

## 📁 Project Structure

```
al-zohra-rms-v2/
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/    # Reusable React components
│   │   ├── context/       # Authentication context
│   │   ├── layouts/       # Page layouts
│   │   ├── pages/         # Page components
│   │   │   ├── Login.jsx
│   │   │   ├── POS.jsx
│   │   │   ├── EmployeeManagement.jsx
│   │   │   ├── Payroll.jsx
│   │   │   ├── Advances.jsx
│   │   │   ├── Inventory.jsx
│   │   │   ├── Finance.jsx
│   │   │   └── MenuManagement.jsx
│   │   ├── App.jsx        # Main app component
│   │   └── main.jsx       # Entry point
│   ├── Dockerfile
│   ├── package.json
│   └── tailwind.config.js
├── server/                 # Node.js/Express backend
│   ├── src/
│   │   ├── config/        # Database configuration
│   │   ├── middleware/    # Authentication middleware
│   │   └── routes/        # API route handlers
│   ├── server.js          # Main server file
│   ├── Dockerfile
│   └── package.json
├── database/
│   └── init.sql           # Database initialization script
├── docker-compose.yml     # Docker Compose configuration
└── README.md              # This file
```

## 🔌 API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - Register new user (Manager/Owner only)
- `GET /api/auth/me` - Get current user info

### Employees
- `GET /api/employees` - List all employees
- `POST /api/employees` - Create new employee
- `PUT /api/employees/:id` - Update employee
- `DELETE /api/employees/:id` - Delete employee (Owner only)

### Menu Management
- `GET /api/menu` - List all menu items
- `POST /api/menu` - Add menu item (Manager/Owner)
- `DELETE /api/menu/:id` - Delete menu item (Owner only)

### POS & Orders
- `POST /api/orders` - Create new order

### Payroll
- `GET /api/employees-payroll` - Get employees with advance info
- `GET /api/payroll/monthly` - Get monthly payroll data
- `GET /api/payroll/advances` - Get all advances
- `POST /api/payroll/advance` - Issue salary advance
- `POST /api/payroll/run` - Process payroll

### Finance
- `GET /api/finance/pnl` - Get P&L statement

### Inventory
- `GET /api/inventory` - List inventory items

## 🎨 UI Features

- **Modern Dark Theme**: Blue accent color (#3b82f6) with glassmorphism effects
- **Responsive Design**: Works on desktop, tablet, and mobile
- **Real-time Updates**: Instant feedback for all operations
- **Toast Notifications**: Success and error messages
- **Confirmation Dialogs**: Prevent accidental deletions
- **Loading States**: Visual feedback during operations

## 🔧 Technologies Used

### Frontend
- **React 18** - UI framework
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Utility-first CSS framework
- **Axios** - HTTP client
- **React Router v6** - Client-side routing
- **React Icons** - Icon library

### Backend
- **Node.js** - Runtime environment
- **Express** - Web framework
- **PostgreSQL 15** - Relational database
- **bcryptjs** - Password hashing
- **JWT** - Authentication tokens

### DevOps
- **Docker** - Containerization
- **Docker Compose** - Multi-container orchestration

## 📝 Database Schema

### Core Tables
- **users** - Login accounts with roles
- **employees** - Employee profiles
- **menu_items** - Restaurant menu
- **inventory_items** - Ingredient/supply inventory

### Transaction Tables
- **journal_entries** - Accounting journal entries
- **ledger_lines** - Double-entry ledger records
- **salary_advances** - Employee salary advances
- **salary_history** - Monthly payroll records

### Reference Tables
- **chart_of_accounts** - Chart of accounts for accounting
- **recipe_ingredients** - Menu item to inventory mappings

## 🚦 Common Workflows

### Processing an Order
1. Click **POS** in sidebar
2. Browse menu items by category
3. Click items to add to cart
4. Set quantities and adjust as needed
5. Click **Checkout** to confirm order
6. System updates inventory automatically

### Adding an Employee
1. Click **Employees** (Manager/Owner only)
2. Click **Add Employee**
3. Fill in all required fields
4. Click **Save Employee**
5. Employee is now in the system

### Processing Payroll
1. Click **Payroll** (Manager/Owner only)
2. Select month and year
3. Review employee salaries and advances
4. Click process for each employee
5. Financial records are updated

### Issuing Salary Advance
1. Click **Advances** 
2. Click **Give Advance**
3. Select employee and enter amount
4. Confirm the advance
5. Advance is recorded and deducted from next payroll

### Managing Menu
1. Click **Menu** (Manager/Owner only)
2. View items grouped by category
3. **Add Item**: Click "Add Menu Item", fill form, save
4. **Delete Item**: Click delete icon, confirm deletion
5. Changes reflect in POS immediately

## 🐛 Troubleshooting

### Containers won't start
```bash
# Check logs
docker-compose logs

# Rebuild images
docker-compose down
docker-compose up -d --build
```

### Database connection error
```bash
# Restart database container
docker-compose restart postgres

# Re-initialize database
docker exec al-zohra-rms-v2-postgres-1 psql -U postgres -d alzohra_rms -f /docker-entrypoint-initdb.d/init.sql
```

### Frontend not loading
```bash
# Clear node modules and reinstall
cd client
rm -rf node_modules package-lock.json
npm install
npm run dev
```

### Authentication fails
- Verify JWT token is being sent in Authorization header
- Check user exists in database
- Confirm user role has required permissions

## 📊 Default Database Seed Data

### Users (for login)
- owner@alzohra.com (Owner role)
- manager@alzohra.com (Manager role)
- staff@alzohra.com (Staff role)

### Sample Menu Items
- Biryani: Chicken Biryani, Mutton Biryani, Vegetable Biryani
- Curry: Butter Chicken, Paneer Tikka Masala, Chicken Tikka
- Bread: Naan, Roti, Paratha
- Starters: Samosa, Pakora, Spring Rolls
- South Indian: Dosa, Idli, Vada
- Beverages: Chai, Lassi, Fresh Juice

### Sample Employees
- John Doe (Chef)
- Jane Smith (Manager)
- Raj Patel (Server)
- Priya Singh (Cashier)
- Arjun Kumar (Kitchen Staff)

## 🔒 Security Features

- **JWT Authentication** - Secure token-based authentication
- **Password Hashing** - bcryptjs for secure password storage
- **Role-Based Access Control** - Fine-grained permission system
- **CORS Configuration** - Cross-origin request handling
- **Input Validation** - Server-side validation for all inputs
- **SQL Injection Prevention** - Parameterized queries

## 📱 Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## 📄 License

This project is proprietary software. All rights reserved.

## 👤 Author

**M Sharik Khan**  
Email: mail.sharik10@gmail.com

## 📞 Support

For issues or questions:
1. Check the [Troubleshooting](#troubleshooting) section
2. Review Docker container logs: `docker-compose logs`
3. Verify database connection: `docker-compose ps`
4. Check API endpoints: Visit http://localhost:5000 in browser

## 🗺️ Future Enhancements

- [ ] Inventory low-stock alerts
- [ ] Customer loyalty program
- [ ] Multi-location support
- [ ] Advanced analytics dashboard
- [ ] Mobile app (React Native)
- [ ] Email notifications for payroll
- [ ] SMS alerts for inventory
- [ ] Receipt printing
- [ ] Integration with payment gateways

---

**Version**: 2.0.0  
**Last Updated**: December 1, 2025  
**Status**: Production Ready
