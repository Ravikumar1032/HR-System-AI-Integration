import "dotenv/config";
import pg from "pg";
import bcrypt from "bcrypt";

const { Client } = pg;

async function createAdmin() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  const email = "admin@hrnexus.com";
  const password = "admin123";
  // The app uses bcrypt.hash(password, 12)
  const passwordHash = await bcrypt.hash(password, 12);

  try {
    // 1. Check or Create Company
    let companyRes = await client.query("SELECT id FROM companies WHERE slug = 'hr-nexus'");
    if (companyRes.rows.length === 0) {
      companyRes = await client.query(
        "INSERT INTO companies (name, slug) VALUES ('HR Nexus Corp', 'hr-nexus') RETURNING id"
      );
    }
    const companyId = companyRes.rows[0].id;

    // 2. Check or Create User
    const userCheck = await client.query("SELECT id, employee_id FROM users WHERE email = $1", [email]);
    let userId;
    let employeeId;

    if (userCheck.rows.length > 0) {
      console.log("Admin user already exists! Updating password.");
      userId = userCheck.rows[0].id;
      employeeId = userCheck.rows[0].employee_id;
      await client.query("UPDATE users SET password_hash = $1, company_id = $2 WHERE id = $3", [passwordHash, companyId, userId]);
    } else {
      const userRes = await client.query(
        "INSERT INTO users (company_id, email, password_hash, is_active, is_email_verified) VALUES ($1, $2, $3, $4, $5) RETURNING id",
        [companyId, email, passwordHash, true, true]
      );
      userId = userRes.rows[0].id;
    }

    // 3. Check or Create Employee Record
    let empRes = await client.query("SELECT id FROM employees WHERE email = $1", [email]);
    if (empRes.rows.length === 0) {
      empRes = await client.query(
        "INSERT INTO employees (company_id, emp_id, first_name, last_name, email, user_id, status) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id",
        [companyId, 'EMP001', 'Super', 'Admin', email, userId, 'active']
      );
    }
    employeeId = empRes.rows[0].id;
    await client.query("UPDATE users SET employee_id = $1 WHERE id = $2", [employeeId, userId]);

    // 4. Create or Find 'admin' Role
    let roleRes = await client.query("SELECT id FROM roles WHERE name = 'admin' AND (company_id = $1 OR is_system_role = true) LIMIT 1", [companyId]);
    if (roleRes.rows.length === 0) {
      roleRes = await client.query(
        "INSERT INTO roles (company_id, name, description, is_system_role) VALUES ($1, 'admin', 'System Administrator', true) RETURNING id",
        [companyId]
      );
    }
    const roleId = roleRes.rows[0].id;

    // 5. Assign Role to User
    const urCheck = await client.query("SELECT id FROM user_roles WHERE user_id = $1 AND role_id = $2", [userId, roleId]);
    if (urCheck.rows.length === 0) {
      await client.query("INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)", [userId, roleId]);
    }

    console.log("Successfully created super user: admin@hrnexus.com / admin123");
  } catch (error) {
    console.error("Failed to create admin:", error);
  } finally {
    await client.end();
  }
}

createAdmin().catch(console.error);
