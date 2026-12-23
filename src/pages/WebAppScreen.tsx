import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { colors } from '../design/tokens';
import { useWebBridge } from '../hooks/useWebBridge';
import { allDishes } from '../services/dishList.service';
import { parseAction, type WebState } from '../services/webState.service';
import { nazarHtml } from '../web/nazarHtml';

/** JSON is valid JavaScript except for these two line separators, which would end the injected statement. */
const safeJson = (value: unknown) => JSON.stringify(value).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const asScript = (state: WebState) => `window.NazarBridge&&window.NazarBridge.receive(${safeJson({ type: 'state', payload: state })});true;`;

/** The app UI running full-screen in a WebView, fed with the app's real state. */
export function WebAppScreen() {
  const { state, dispatch } = useWebBridge();
  // The library's default generic (`undefined`) collapses the props to `never` under strict mode.
  const web = useRef<WebView<object>>(null);
  const [ready, setReady] = useState(false);
  const latest = useRef(state);
  latest.current = state;
  const act = useRef(dispatch);
  act.current = dispatch;

  const push = useCallback(() => web.current?.injectJavaScript(asScript(latest.current)), []);

  useEffect(() => {
    if (!ready) return;
    // One frame of debounce: several hooks often change in the same tick.
    const frame = requestAnimationFrame(push);
    return () => cancelAnimationFrame(frame);
  }, [ready, state, push]);

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      const action = parseAction(event.nativeEvent.data);
      if (!action) return;
      if (action.type === 'ready') {
        setReady(true);
        // Sent once per page load: the list is static and too large to repeat with every state.
        web.current?.injectJavaScript(`window.NazarBridge&&window.NazarBridge.receive(${safeJson({ type: 'dishes', payload: allDishes() })});true;`);
        push();
        return;
      }
      act.current(action);
    },
    [push]
  );

  const dark = state.capture?.status === 'running' || state.capture?.status === 'error';
  return (
    <View style={styles.screen}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <WebView<object>
        ref={web}
        style={styles.web}
        source={{ html: nazarHtml, baseUrl: 'about:blank' }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled={false}
        scrollEnabled
        bounces={false}
        overScrollMode="never"
        automaticallyAdjustContentInsets={false}
        contentInsetAdjustmentBehavior="never"
        setSupportMultipleWindows={false}
        onMessage={onMessage}
        // A reloaded page has lost its state and will say 'ready' again.
        onLoadStart={() => setReady(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  web: { flex: 1, backgroundColor: colors.background },
});
