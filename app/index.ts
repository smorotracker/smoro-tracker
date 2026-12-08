import { registerRootComponent } from 'expo';

// Background tasks must be defined before the app renders.
import './src/location/tracking';
import App from './App';

registerRootComponent(App);
