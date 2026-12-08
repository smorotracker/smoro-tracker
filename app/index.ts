import { registerRootComponent } from 'expo';

// Background tasks must be defined when the app loads, before anything else.
import './src/services/tracking';
import App from './App';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
