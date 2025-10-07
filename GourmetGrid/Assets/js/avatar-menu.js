// avatar-menu.js - shows a dropdown when clicking user avatar
document.addEventListener('DOMContentLoaded', () => {
    function closeAllMenus() {
        document.querySelectorAll('.gg-avatar-menu').forEach(m => m.classList.add('hidden'))
    }

    document.body.addEventListener('click', (e) => {
        // close when clicking outside
        if (!e.target.closest('.gg-avatar-wrap')) {
            closeAllMenus()
        }
    })

    document.querySelectorAll('.gg-avatar-wrap').forEach(wrap => {
        const img = wrap.querySelector('.gg-avatar')
        const menu = wrap.querySelector('.gg-avatar-menu')
        const usernameEl = menu && menu.querySelector('.gg-username')

        async function refreshUsername(){
            const token = localStorage.getItem('gg_token')
            let username = localStorage.getItem('gg_username') || 'User'
            let avatarURL = null
            if(token){
                try{
                    const res = await fetch((window.AUTH_API_BASE || 'http://localhost:4000/api/auth') + '/me', { headers: { Authorization: 'Bearer ' + token } })
                    if(res.ok){
                        const data = await res.json()
                        username = data.username || username
                        avatarURL = data.avatarURL
                    }
                }catch(e){ /* ignore */ }
            }
            if(usernameEl) usernameEl.textContent = username
            if(avatarURL && img) img.src = avatarURL
        }

        refreshUsername()

        img && img.addEventListener('click', (ev) => {
            ev.stopPropagation()
            // toggle
            const isHidden = menu.classList.contains('hidden')
            closeAllMenus()
            if(isHidden) menu.classList.remove('hidden')
            else menu.classList.add('hidden')
        })

        // sign out button
        const signout = menu && menu.querySelector('.gg-signout')
        if(signout) signout.addEventListener('click', () => {
            localStorage.removeItem('gg_token')
            localStorage.removeItem('gg_username')
            // redirect to sign-in
            window.location.href = 'sign-in.html'
        })

        // account link
        const acct = menu && menu.querySelector('.gg-account')
        if(acct) acct.addEventListener('click', (e)=>{
            e.preventDefault()
            window.location.href = 'acct.html'
        })
    })
})
