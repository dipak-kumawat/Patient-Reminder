import React from 'react';
import { StatusBar, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PaperIcon } from './src/components/PaperIcon';
import { RootNavigator } from './src/navigation/RootNavigator';
import { paperTheme } from './src/theme';

const renderPaperIcon = (props: { name: string; color?: string; size: number }) => (
  <PaperIcon {...props} />
);

function App(): React.JSX.Element {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <PaperProvider
          theme={paperTheme}
          settings={{
            icon: renderPaperIcon,
          }}
        >
          <StatusBar barStyle="dark-content" />
          <RootNavigator />
        </PaperProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});

export default App;
