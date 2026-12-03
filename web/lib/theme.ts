/** Inline script for <head>: sets the theme class before first paint so there is no flash. */
export const THEME_SCRIPT = `(function(){try{var m=localStorage.getItem('ad-theme');if(!m){m=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}if(m==='dark')document.documentElement.classList.add('dark')}catch(e){}})()`
