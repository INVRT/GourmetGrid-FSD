const express = require('express')
const router = express.Router()
const bcrypt = require('bcryptjs')
const validator = require('validator')
const crypto = require('crypto')
const User = require('../models/User')
const jwt = require('jsonwebtoken')

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret'

function authMiddleware(req, res, next){
    const auth = req.headers.authorization
    if(!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ message: 'Unauthorized' })
    const token = auth.slice(7)
    try{
        const payload = jwt.verify(token, JWT_SECRET)
        req.user = payload
        next()
    }catch(err){ return res.status(401).json({ message: 'Invalid token' }) }
}
const nodemailer = require('nodemailer')

const SMTP_HOST = process.env.SMTP_HOST
const SMTP_PORT = process.env.SMTP_PORT
const SMTP_USER = process.env.SMTP_USER
const SMTP_PASS = process.env.SMTP_PASS

const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT == 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined
})

function generateOtp(){
    return Math.floor(100000 + Math.random()*900000).toString()
}

async function sendOtpEmail(to, otp, purpose){
    const subject = purpose === 'signup' ? 'Verify your GourmetGrid account' : 'Your GourmetGrid password reset code'
    const text = `Your ${purpose} OTP is: ${otp}. It expires in 10 minutes.`
    await transporter.sendMail({ from: SMTP_USER, to, subject, text })
}

// signup: create user with password hash, generate OTP and send email
router.post('/signup', async (req, res)=>{
    const { username, email, password } = req.body
    if(!username || username.length < 3) return res.status(400).json({ message: 'Username too short' })
    if(!validator.isEmail(email)) return res.status(400).json({ message: 'Invalid email' })
    if(!password || password.length < 8) return res.status(400).json({ message: 'Password too short' })
    try{
        let existingEmail = await User.findOne({ email })
        if(existingEmail) return res.status(400).json({ message: 'Email already registered' })
        let existingUser = await User.findOne({ username })
        if(existingUser) return res.status(400).json({ message: 'Username already taken' })
        const passwordHash = await bcrypt.hash(password, 10)
        const otp = generateOtp()
        const otpExpires = new Date(Date.now() + 10*60*1000)
        const user = new User({ username, email, passwordHash, otp, otpExpires })
        await user.save()
        await sendOtpEmail(email, otp, 'signup')
        res.json({ message: 'OTP sent' })
    }catch(err){ console.error(err); res.status(500).json({ message: 'Server error' }) }
})

// login
router.post('/login', async (req, res)=>{
    const { email, password } = req.body
    if(!validator.isEmail(email)) return res.status(400).json({ message: 'Invalid email' })
    try{
        const user = await User.findOne({ email })
        if(!user) return res.status(400).json({ message: 'Invalid credentials' })
        const ok = await bcrypt.compare(password, user.passwordHash)
        if(!ok) return res.status(400).json({ message: 'Invalid credentials' })
        // Issue JWT
        const token = jwt.sign({ sub: user._id, username: user.username, email: user.email }, JWT_SECRET, { expiresIn: '7d' })
        res.json({ message: 'Logged in', token, username: user.username, email: user.email })
    }catch(err){ console.error(err); res.status(500).json({ message: 'Server error' }) }
})

// forgot password: generate OTP and send
router.post('/forgot', async (req, res)=>{
    const { email } = req.body
    if(!validator.isEmail(email)) return res.status(400).json({ message: 'Invalid email' })
    try{
        const user = await User.findOne({ email })
        if(!user) return res.status(400).json({ message: 'No account with that email' })
        const otp = generateOtp()
        user.otp = otp
        user.otpExpires = new Date(Date.now() + 10*60*1000)
        await user.save()
        await sendOtpEmail(email, otp, 'forgot')
        res.json({ message: 'OTP sent' })
    }catch(err){ console.error(err); res.status(500).json({ message: 'Server error' }) }
})

// verify OTP (for signup or forgot)
router.post('/verify-otp', async (req, res)=>{
    const { email, otp, purpose } = req.body
    if(!validator.isEmail(email) || !otp) return res.status(400).json({ message: 'Invalid request' })
    try{
        const user = await User.findOne({ email })
        if(!user) return res.status(400).json({ message: 'No account' })
        if(!user.otp || user.otp !== otp) return res.status(400).json({ message: 'Invalid OTP' })
        if(user.otpExpires < new Date()) return res.status(400).json({ message: 'OTP expired' })
        // On signup, clear otp and keep user active. On forgot, allow next step.
        user.otp = undefined
        user.otpExpires = undefined
        await user.save()
        res.json({ message: 'OK' })
    }catch(err){ console.error(err); res.status(500).json({ message: 'Server error' }) }
})

// reset password after OTP verification
router.post('/reset', async (req, res)=>{
    const { email, otp, password } = req.body
    if(!validator.isEmail(email) || !otp || !password) return res.status(400).json({ message: 'Invalid request' })
    if(password.length < 8) return res.status(400).json({ message: 'Password too short' })
    try{
        const user = await User.findOne({ email })
        if(!user) return res.status(400).json({ message: 'No account' })
        if(!user.otp || user.otp !== otp) return res.status(400).json({ message: 'Invalid OTP' })
        if(user.otpExpires < new Date()) return res.status(400).json({ message: 'OTP expired' })
        user.passwordHash = await bcrypt.hash(password, 10)
        user.otp = undefined
        user.otpExpires = undefined
        await user.save()
        res.json({ message: 'Password reset' })
    }catch(err){ console.error(err); res.status(500).json({ message: 'Server error' }) }
})

// get current user
router.get('/me', authMiddleware, async (req, res)=>{
    try{
        const user = await User.findById(req.user.sub).select('username email avatarURL')
        if(!user) return res.status(404).json({ message: 'Not found' })
        res.json({ username: user.username, email: user.email, avatarURL: user.avatarURL })
    }catch(err){ console.error(err); res.status(500).json({ message: 'Server error' }) }
})

module.exports = router

