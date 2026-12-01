/**
 * App entry. Defines the background notification task before Expo Router
 * loads, so a headless background run (no UI) finds the task and its data
 * source; then hands over to Expo Router.
 */
import { setupNotifications } from './src/boot/notifications';
import 'expo-router/entry';

setupNotifications();
