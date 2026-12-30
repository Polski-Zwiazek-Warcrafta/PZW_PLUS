import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { makeRouter } from './router';
import './styles/main.css';
import App from './App.vue';
createApp(App).use(createPinia()).use(makeRouter()).mount('#app');
