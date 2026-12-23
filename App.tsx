import { AppShell } from './src/pages/AppShell';
import { WebAppScreen } from './src/pages/WebAppScreen';

const USE_WEB_UI = true;

export default function App() {
  return USE_WEB_UI ? <WebAppScreen /> : <AppShell />;
}
