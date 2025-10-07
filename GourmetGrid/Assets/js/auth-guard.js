// auth-guard.js - include on pages that require signed-in user
(function(){
    const token = localStorage.getItem('gg_token')
    const isGuest = localStorage.getItem('isGuest') === 'true'
    const current = window.location.pathname.split('/').pop() || 'home.html'

    // If guest, allow visiting public pages but adapt UI
    if (isGuest) {
        const restrictedPages = ['acct.html']
        if (restrictedPages.includes(current)) {
            window.location.href = 'sign-in.html?next=' + encodeURIComponent(current)
            return
        }

        document.addEventListener('DOMContentLoaded', () => {
            // 1) Replace avatar area with a small 'Sign In' pill (translucent style)
            const avatarWrap = document.querySelector('.gg-avatar-wrap')
            if (avatarWrap) {
                const pill = document.createElement('a')
                pill.href = 'sign-in.html'
                pill.className = 'inline-flex items-center px-3 py-1.5 rounded-full text-sm font-semibold text-orange-600 bg-white/80 backdrop-blur-sm border border-orange-200 shadow-sm hover:bg-white'
                pill.textContent = 'Sign In'
                // replace the whole wrap so existing avatar-menu toggles won't fire
                avatarWrap.replaceWith(pill)
            }

            // 2) Grey-out / disable Plan links in nav (match by link text 'Plan')
            document.querySelectorAll('a, button').forEach(el => {
                if (el.textContent && el.textContent.trim() === 'Plan') {
                    el.classList.add('opacity-50', 'cursor-not-allowed', 'text-gray-400')
                    el.setAttribute('aria-disabled', 'true')
                    el.addEventListener('click', (e) => e.preventDefault())
                }
            })

            // 3) Ensure Post button shows a translucent guest modal instead of doing nothing
            function createGuestModal(){
                if (document.getElementById('guest-modal')) return
                const modal = document.createElement('div')
                modal.id = 'guest-modal'
                modal.className = 'fixed inset-0 z-50 hidden items-center justify-center'
                modal.innerHTML = `
                    <div class="absolute inset-0 bg-black/50 backdrop-blur-sm"></div>
                    <div class="relative max-w-md w-full bg-white/80 backdrop-blur-lg rounded-xl p-6 mx-4 shadow-xl">
                        <h3 class="text-xl font-bold text-gray-900">Sign in for more features</h3>
                        <p class="mt-2 text-gray-700">Sign in for more features, like posting and planning. You can also continue exploring as a guest.</p>
                        <div class="mt-4 flex gap-3 justify-end">
                            <button id="guest-modal-close" class="px-4 py-2 rounded-md bg-white border">Close</button>
                            <a id="guest-modal-signin" href="sign-in.html" class="px-4 py-2 rounded-md bg-orange-500 text-white font-semibold">Sign in</a>
                        </div>
                    </div>
                `
                document.body.appendChild(modal)

                // handlers
                document.getElementById('guest-modal-close').addEventListener('click', () => {
                    modal.classList.add('hidden')
                })
            }

            createGuestModal()

            // find floating Post button (looks for button with 'Post' text)
            const postBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.trim() === 'Post')
            if (postBtn) {
                postBtn.addEventListener('click', (e) => {
                    e.preventDefault()
                    const modal = document.getElementById('guest-modal')
                    if (modal) modal.classList.remove('hidden')
                })
            }

            // Also convert any elements marked .post-btn to show modal
            document.querySelectorAll('.post-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.preventDefault()
                    const modal = document.getElementById('guest-modal')
                    if (modal) modal.classList.remove('hidden')
                })
            })
        })

        return
    }

    // Not guest: require auth token for protected pages
    if(!token){
        window.location.href = 'sign-in.html?next=' + encodeURIComponent(current)
    }
})()
