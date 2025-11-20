import { FastifyPluginAsync } from 'fastify'
import jwt from 'jsonwebtoken'
import type { LoginRequest, SignupRequest, LoginResponse, User, Region } from '../types/index.js'
import { FastifyInstance } from 'fastify'

// Demo regions database - Updated to match frontend structure with comprehensive data
const demoRegions: Region[] = [
  // Andaman and Nicobar Islands
  {
    id: 'AN-AN02',
    name: 'Nicobars',
    code: 'AN02',
    state: 'Andaman & Nicobar Islands',
    district: 'Nicobars',
    villages: ["Nicobars", "Car Nicobar", "Nancowry", "Great Nicobar"],
    admin_count: 1,
    user_count: 10,
    created_at: new Date().toISOString()
  },
  {
    id: 'AN-AN03',
    name: 'North  & Middle Andaman',
    code: 'AN03',
    state: 'Andaman & Nicobar Islands',
    district: 'North  & Middle Andaman',
    villages: ["North  & Middle Andaman", "Diglipur", "Mayabunder", "Rangat"],
    admin_count: 1,
    user_count: 8,
    created_at: new Date().toISOString()
  },
  {
    id: 'AN-AN04',
    name: 'South Andaman',
    code: 'AN04',
    state: 'Andaman & Nicobar Islands',
    district: 'South Andaman',
    villages: ["South Andaman", "Ferrargunj", "Port Blair", "Little Andaman"],
    admin_count: 1,
    user_count: 12,
    created_at: new Date().toISOString()
  },
  // Andhra Pradesh
  {
    id: 'AP-AP02',
    name: 'Adilabad',
    code: 'AP02',
    state: 'Andhra Pradesh',
    district: 'Adilabad',
    villages: ["Adilabad", "Tamsi", "Jainad", "Bela", "Talamadugu", "Gudihathnoor", "Inderavelly", "Narnoor", "Kerameri ", "Wankdi", "Sirpur (T)", "Kouthala", "Bejjur", "Kagaznagar", "Asifabad ", "Jainoor", "Utnoor", "Ichoda", "Bazarhathnoor", "Boath", "Neradigonda", "Sirpur", "Rebbana", "Bhimini", "Dahegaon", "Vemanpalle", "Nennal", "Tandur", "Tiryani", "Jannaram", "Kaddam (Peddur)", "Sarangapur", "Kuntala", "Kubeer", "Bhainsa", "Tanoor", "Mudhole", "Lokeswaram", "Dilawarpur", "Nirmal", "Laxmanchanda", "Mamda", "Khanapur", "Dandepalle", "Kasipet", "Bellampalle", "Kotapalle", "Mandamarri", "Luxettipet", "Mancherial"],
    admin_count: 2,
    user_count: 15,
    created_at: new Date().toISOString()
  },
  {
    id: 'AP-AP03',
    name: 'Nizamabad',
    code: 'AP03',
    state: 'Andhra Pradesh',
    district: 'Nizamabad',
    villages: ["Nizamabad", "Ranjal", "Navipet", "Nandipet", "Armur", "Balkonda", "Mortad", "Kammarpalle", "Bheemgal", "Velpur", "Jakranpalle", "Makloor", "Yedpalle", "Bodhan", "Kotgiri", "Madnoor", "Jukkal", "Bichkunda", "Birkoor", "Varni", "Dichpalle", "Dharpalle", "Sirkonda", "Machareddy", "Sadasivanagar", "Gandhari", "Banswada", "Pitlam", "Nizamsagar", "Yellareddy", "Nagareddipet", "Lingampet", "Tadwai", "Kamareddy", "Bhiknoor", "Domakonda"],
    admin_count: 2,
    user_count: 18,
    created_at: new Date().toISOString()
  },
  {
    id: 'AP-AP15',
    name: 'East Godavari',
    code: 'AP15',
    state: 'Andhra Pradesh',
    district: 'East Godavari',
    villages: ["East Godavari", "Maredumilli", "Devipatnam", "Y. Ramavaram", "Addateegala", "Rajavommangi", "Kotananduru", "Tuni", "Rowthulapudi", "Sankhavaram", "Yeleswaram", "Gangavaram", "Rampachodavaram", "Seethanagaram", "Gokavaram", "Jaggampeta", "Kirlampudi", "Prathipadu", "Thondangi", "Gollaprolu", "Peddapuram", "Gandepalle", "Korukonda", "Rajahmundry (Urban)", "Rajahmundry Rural", "Rajanagaram", "Rangampeta", "Samalkota", "Pithapuram", "Kothapalle", "Kakinada (Rural)", "Kakinada (Urban)", "Pedapudi", "Biccavolu", "Anaparthy", "Kadiam", "Atreyapuram", "Mandapeta", "Rayavaram", "Karapa", "Kajuluru", "Ramachandrapuram", "Alamuru", "Ravulapalem", "Kothapeta", "Kapileswarapuram", "Pamarru", "Thallarevu", "I. Polavaram", "Mummidivaram"],
    admin_count: 2,
    user_count: 20,
    created_at: new Date().toISOString()
  },
  // Assam
  {
    id: 'AS-AS01',
    name: 'Kamrup Metropolitan',
    code: 'AS01',
    state: 'Assam',
    district: 'Kamrup Metropolitan',
    villages: ['Guwahati', 'North Guwahati', 'Pragjyotishpur'],
    admin_count: 2,
    user_count: 25,
    created_at: new Date().toISOString()
  },
  {
    id: 'AS-AS02',
    name: 'Nagaon',
    code: 'AS02',
    state: 'Assam',
    district: 'Nagaon',
    villages: ['Nagaon', 'Raha', 'Hojai'],
    admin_count: 1,
    user_count: 15,
    created_at: new Date().toISOString()
  },
  {
    id: 'AS-AS03',
    name: 'Dibrugarh',
    code: 'AS03',
    state: 'Assam',
    district: 'Dibrugarh',
    villages: ['Dibrugarh', 'Tinsukia', 'Sibsagar'],
    admin_count: 1,
    user_count: 12,
    created_at: new Date().toISOString()
  },
  // Bihar
  {
    id: 'BR-BR01',
    name: 'Patna',
    code: 'BR01',
    state: 'Bihar',
    district: 'Patna',
    villages: ['Patna', 'Danapur', 'Bihta'],
    admin_count: 3,
    user_count: 30,
    created_at: new Date().toISOString()
  },
  {
    id: 'BR-BR02',
    name: 'Gaya',
    code: 'BR02',
    state: 'Bihar',
    district: 'Gaya',
    villages: ['Gaya', 'Bodh Gaya', 'Wazirganj'],
    admin_count: 2,
    user_count: 20,
    created_at: new Date().toISOString()
  },
  {
    id: 'BR-BR03',
    name: 'Bhagalpur',
    code: 'BR03',
    state: 'Bihar',
    district: 'Bhagalpur',
    villages: ['Bhagalpur', 'Sultanganj', 'Nathnagar'],
    admin_count: 1,
    user_count: 15,
    created_at: new Date().toISOString()
  },
  // Chhattisgarh
  {
    id: 'CT-CT01',
    name: 'Raipur',
    code: 'CT01',
    state: 'Chhattisgarh',
    district: 'Raipur',
    villages: ['Raipur', 'Abhanpur', 'Arang'],
    admin_count: 2,
    user_count: 18,
    created_at: new Date().toISOString()
  },
  {
    id: 'CT-CT02',
    name: 'Bilaspur',
    code: 'CT02',
    state: 'Chhattisgarh',
    district: 'Bilaspur',
    villages: ['Bilaspur', 'Kota', 'Pendra'],
    admin_count: 1,
    user_count: 12,
    created_at: new Date().toISOString()
  },
  {
    id: 'CT-CT03',
    name: 'Durg',
    code: 'CT03',
    state: 'Chhattisgarh',
    district: 'Durg',
    villages: ['Durg', 'Bhilai', 'Patan'],
    admin_count: 1,
    user_count: 14,
    created_at: new Date().toISOString()
  },
  // Gujarat
  {
    id: 'GJ-GJ01',
    name: 'Ahmedabad',
    code: 'GJ01',
    state: 'Gujarat',
    district: 'Ahmedabad',
    villages: ['Ahmedabad', 'Sanand', 'Viramgam'],
    admin_count: 3,
    user_count: 35,
    created_at: new Date().toISOString()
  },
  {
    id: 'GJ-GJ02',
    name: 'Surat',
    code: 'GJ02',
    state: 'Gujarat',
    district: 'Surat',
    villages: ['Surat', 'Bardoli', 'Mangrol'],
    admin_count: 2,
    user_count: 28,
    created_at: new Date().toISOString()
  },
  {
    id: 'GJ-GJ03',
    name: 'Vadodara',
    code: 'GJ03',
    state: 'Gujarat',
    district: 'Vadodara',
    villages: ['Vadodara', 'Dabhoi', 'Padra'],
    admin_count: 2,
    user_count: 25,
    created_at: new Date().toISOString()
  }
]

// Demo users database (in production, this would be in a real database)
const demoUsers: (User & { password: string })[] = [
  {
    id: 'user_001',
    firstName: 'राज',
    lastName: 'पटेल',
    email: 'raj.patel@village.com',
    phone: '+919876543210',
    password: 'user123',
    role: 'user',
    region_id: 'AP-AP02',
    village_id: 'Adilabad',
    created_at: new Date().toISOString(),
    status: 'active'
  },
  {
    id: 'admin_001',
    firstName: 'सुनीता',
    lastName: 'शर्मा',
    email: 'sunita.sharma@admin.gov.in',
    phone: '+919876543211',
    password: 'admin123',
    role: 'admin',
    region_id: 'AP-AP02',
    created_at: new Date().toISOString(),
    status: 'active'
  },
  {
    id: 'admin_002',
    firstName: 'अमित',
    lastName: 'पटेल',
    email: 'amit.patel@admin.gov.in',
    phone: '+919876543213',
    password: 'admin123',
    role: 'admin',
    region_id: 'AP-AP02',
    created_at: new Date().toISOString(),
    status: 'active'
  },
  {
    id: 'engineer_001',
    firstName: 'विकास',
    lastName: 'कुमार',
    email: 'vikas.kumar@engineer.gov.in',
    phone: '+919876543212',
    password: 'engineer123',
    role: 'government_engineer',
    region_id: 'AP-AP02',
    created_at: new Date().toISOString(),
    status: 'active'
  }
]

export async function authRoutes(fastify: FastifyInstance) {
  // Login endpoint
  fastify.post('/login', async (request, reply) => {
    const { email, password } = request.body as LoginRequest
    
    // Find user by email and password
    const user = demoUsers.find(u => u.email === email && u.password === password)
    
    if (user) {
    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role, region_id: user.region_id },
      'demo-secret-key',
      { expiresIn: '24h' }
    )
      
      // Return user without password
      const { password: _, ...userWithoutPassword } = user
      
      return {
        success: true,
        token,
        user: userWithoutPassword
      }
    }
    
    return reply.status(401).send({
      success: false,
      message: 'Invalid email or password'
    })
  })
  
  // Signup endpoint
  fastify.post('/signup', async (request, reply) => {
    const { firstName, lastName, email, phone, password, role, region_id, village_id } = request.body as SignupRequest
    
    // Check if user already exists
    const existingUser = demoUsers.find(u => u.email === email || u.phone === phone)
    if (existingUser) {
      return reply.status(400).send({
        success: false,
        message: 'User with this email or phone already exists'
      })
    }
    
    // Validate region exists
    const region = demoRegions.find(r => r.id === region_id)
    if (!region) {
      return reply.status(400).send({
        success: false,
        message: 'Invalid region selected'
      })
    }
    
    // Create new user
    const newUser: User & { password: string } = {
      id: 'user_' + Date.now(),
      firstName,
      lastName,
      email,
      phone,
      password,
      role,
      region_id,
      village_id: role === 'user' ? village_id : undefined,
      created_at: new Date().toISOString(),
      status: 'active'
    }
    
    // Add to demo users array (in production, save to database)
    demoUsers.push(newUser)
    
    // Update region user count
    region.user_count++
    if (role === 'admin') {
      region.admin_count++
    }
    
    const token = jwt.sign(
      { userId: newUser.id, email: newUser.email, role: newUser.role, region_id: newUser.region_id },
      'demo-secret-key',
      { expiresIn: '24h' }
    )
    
    // Return user without password
    const { password: _, ...userWithoutPassword } = newUser
    
    return {
      success: true,
      token,
      user: userWithoutPassword
    }
  })
  
  // Verify token endpoint
  fastify.get('/verify', async (request, reply) => {
    const token = request.headers.authorization?.replace('Bearer ', '')
    
    if (!token) {
      return reply.status(401).send({
        success: false,
        message: 'No token provided'
      })
    }
    
    try {
      const decoded = jwt.verify(token, 'demo-secret-key') as any
      const user = demoUsers.find(u => u.id === decoded.userId)
      
      if (user) {
        const { password: _, ...userWithoutPassword } = user
        return {
          success: true,
          user: userWithoutPassword
        }
      }
    } catch (error) {
      // Invalid token
    }
    
    return reply.status(401).send({
      success: false,
      message: 'Invalid token'
    })
  })
  
  // Get all regions
  fastify.get('/regions', async (request, reply) => {
    return {
      success: true,
      data: demoRegions
    }
  })
  
  // Get users by region (admin only)
  fastify.get('/users', async (request, reply) => {
    const token = request.headers.authorization?.replace('Bearer ', '')
    
    if (!token) {
      return reply.status(401).send({
        success: false,
        message: 'No token provided'
      })
    }
    
    try {
      const decoded = jwt.verify(token, 'demo-secret-key') as any
      const user = demoUsers.find(u => u.id === decoded.userId)
      
      if (user && (user.role === 'admin' || user.role === 'government_engineer')) {
        let filteredUsers = demoUsers
        
        // If admin, only show users from their region
        if (user.role === 'admin') {
          filteredUsers = demoUsers.filter(u => u.region_id === user.region_id)
        }
        
        const usersWithoutPasswords = filteredUsers.map(({ password, ...user }) => user)
        return {
          success: true,
          data: usersWithoutPasswords
        }
      }
    } catch (error) {
      // Invalid token
    }
    
    return reply.status(403).send({
      success: false,
      message: 'Access denied'
    })
  })
  
  // Get region admins for user requests
  fastify.get('/region-admins/:regionId', async (request, reply) => {
    const { regionId } = request.params as { regionId: string }
    
    const admins = demoUsers.filter(u => u.role === 'admin' && u.region_id === regionId)
    const usersWithoutPasswords = admins.map(({ password, ...user }) => user)
    
    return {
      success: true,
      data: usersWithoutPasswords
    }
  })
}
