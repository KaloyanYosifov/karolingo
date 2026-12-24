import './assets/base.css'
import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createPersistedState } from 'pinia-plugin-persistedstate'

import App from './App.vue'
import router from './router'
import { startStateSync } from './services/stateSync'
import { loadCapabilities } from './services/capabilities'

const app = createApp(App)

const pinia = createPinia()
pinia.use(createPersistedState({ storage: localStorage }))

app.use(pinia)

// Views create the starter decks when they mount, so load the server state first.
await Promise.all([startStateSync(pinia), loadCapabilities()])

app.use(router)

app.mount('#app')
