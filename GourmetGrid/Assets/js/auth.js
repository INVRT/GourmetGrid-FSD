// auth.js - client-side auth helper
// Exposes authClient with methods: login, signup, requestPasswordReset, verifyOtp, resetPassword

const API_BASE = window.AUTH_API_BASE || 'http://localhost:4000/api/auth'

function jsonFetch(url, opts={}){
    return fetch(url, Object.assign({
        headers: { 'Content-Type': 'application/json' }
    }, opts)).then(async res => {
        const data = await res.json().catch(()=>null)
        if(!res.ok) throw new Error(data?.message || 'Request failed')
        return data
    })
}

const authClient = {
    async login({email, password}){
        if(!email || !password) throw new Error('Email and password required')
        const data = await jsonFetch(`${API_BASE}/login`, { method: 'POST', body: JSON.stringify({ email, password }) })
        // store token if provided
        if(data.token) localStorage.setItem('gg_token', data.token)
        if(data.username) localStorage.setItem('gg_username', data.username)
        return data
    },
    async signup({email, password, username}){
        if(!email || !password || !username) throw new Error('Email, username and password required')
        return jsonFetch(`${API_BASE}/signup`, { method: 'POST', body: JSON.stringify({ email, password, username }) })
    },
    async requestPasswordReset({email}){
        if(!email) throw new Error('Email required')
        return jsonFetch(`${API_BASE}/forgot`, { method: 'POST', body: JSON.stringify({ email }) })
    },
    async verifyOtp({email, otp, purpose}){
        if(!email || !otp) throw new Error('Email and otp required')
        return jsonFetch(`${API_BASE}/verify-otp`, { method: 'POST', body: JSON.stringify({ email, otp, purpose }) })
    },
    async resetPassword({email, otp, password}){
        if(!email || !otp || !password) throw new Error('Missing fields')
        return jsonFetch(`${API_BASE}/reset`, { method: 'POST', body: JSON.stringify({ email, otp, password }) })
    }
}

// Expose globally for pages to use
window.authClient = authClient

// Note: do not use ES module exports so this file can be loaded via a normal <script> tag
