import jwt from 'jsonwebtoken';
// Demo users database (in production, this would be in a real database)
const demoUsers = [
    {
        id: 'user_001',
        firstName: 'राज',
        lastName: 'पटेल',
        email: 'raj.patel@village.com',
        phone: '+919876543210',
        password: 'user123',
        role: 'user',
        village_id: 'village1',
        created_at: new Date().toISOString()
    },
    {
        id: 'admin_001',
        firstName: 'सुनीता',
        lastName: 'शर्मा',
        email: 'sunita.sharma@admin.gov.in',
        phone: '+919876543211',
        password: 'admin123',
        role: 'admin',
        created_at: new Date().toISOString()
    },
    {
        id: 'engineer_001',
        firstName: 'विकास',
        lastName: 'कुमार',
        email: 'vikas.kumar@engineer.gov.in',
        phone: '+919876543212',
        password: 'engineer123',
        role: 'government_engineer',
        created_at: new Date().toISOString()
    }
];
export async function authRoutes(fastify) {
    // Login endpoint
    fastify.post('/login', async (request, reply) => {
        const { email, password } = request.body;
        // Find user by email and password
        const user = demoUsers.find(u => u.email === email && u.password === password);
        if (user) {
            const token = jwt.sign({ userId: user.id, email: user.email, role: user.role }, 'demo-secret-key', { expiresIn: '24h' });
            // Return user without password
            const { password: _, ...userWithoutPassword } = user;
            return {
                success: true,
                token,
                user: userWithoutPassword
            };
        }
        return reply.status(401).send({
            success: false,
            message: 'Invalid email or password'
        });
    });
    // Signup endpoint
    fastify.post('/signup', async (request, reply) => {
        const { firstName, lastName, email, phone, password, role } = request.body;
        // Check if user already exists
        const existingUser = demoUsers.find(u => u.email === email || u.phone === phone);
        if (existingUser) {
            return reply.status(400).send({
                success: false,
                message: 'User with this email or phone already exists'
            });
        }
        // Create new user
        const newUser = {
            id: 'user_' + Date.now(),
            firstName,
            lastName,
            email,
            phone,
            password,
            role,
            village_id: role === 'user' ? 'village1' : undefined,
            created_at: new Date().toISOString()
        };
        // Add to demo users array (in production, save to database)
        demoUsers.push(newUser);
        const token = jwt.sign({ userId: newUser.id, email: newUser.email, role: newUser.role }, 'demo-secret-key', { expiresIn: '24h' });
        // Return user without password
        const { password: _, ...userWithoutPassword } = newUser;
        return {
            success: true,
            token,
            user: userWithoutPassword
        };
    });
    // Verify token endpoint
    fastify.get('/verify', async (request, reply) => {
        const token = request.headers.authorization?.replace('Bearer ', '');
        if (!token) {
            return reply.status(401).send({
                success: false,
                message: 'No token provided'
            });
        }
        try {
            const decoded = jwt.verify(token, 'demo-secret-key');
            const user = demoUsers.find(u => u.id === decoded.userId);
            if (user) {
                const { password: _, ...userWithoutPassword } = user;
                return {
                    success: true,
                    user: userWithoutPassword
                };
            }
        }
        catch (error) {
            // Invalid token
        }
        return reply.status(401).send({
            success: false,
            message: 'Invalid token'
        });
    });
    // Get all users (admin only)
    fastify.get('/users', async (request, reply) => {
        const token = request.headers.authorization?.replace('Bearer ', '');
        if (!token) {
            return reply.status(401).send({
                success: false,
                message: 'No token provided'
            });
        }
        try {
            const decoded = jwt.verify(token, 'demo-secret-key');
            const user = demoUsers.find(u => u.id === decoded.userId);
            if (user && user.role === 'admin') {
                const usersWithoutPasswords = demoUsers.map(({ password, ...user }) => user);
                return {
                    success: true,
                    data: usersWithoutPasswords
                };
            }
        }
        catch (error) {
            // Invalid token
        }
        return reply.status(403).send({
            success: false,
            message: 'Access denied'
        });
    });
}
