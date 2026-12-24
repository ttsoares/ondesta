// OndEsta phone: Settings → Houses → Capture (design.md "Phone app").
// shortcut: three screens switched by state, no router; add expo-router if screens or deep links grow.
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { loadLastHouse, loadSettings, type House, type Settings } from "./lib/api";
import { SettingsScreen } from "./screens/SettingsScreen";
import { HousesScreen } from "./screens/HousesScreen";
import { CaptureScreen } from "./screens/CaptureScreen";

type Screen = "settings" | "houses" | "capture";

export default function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [house, setHouse] = useState<House | null>(null);
  const [screen, setScreen] = useState<Screen>("settings");

  useEffect(() => {
    Promise.all([loadSettings(), loadLastHouse()]).then(([s, h]) => {
      setSettings(s);
      setHouse(h);
      setScreen(!s.token ? "settings" : h ? "capture" : "houses");
    });
  }, []);

  if (!settings)
    return <View style={{ flex: 1, backgroundColor: "#000", justifyContent: "center" }}><ActivityIndicator size="large" color="#f5f5f5" /></View>;

  return (
    // Edge-to-edge Android: keep content clear of the status bar and the navigation buttons
    <SafeAreaProvider>
    <SafeAreaView style={{ flex: 1, backgroundColor: "#000" }}>
      <StatusBar style="light" />
      {screen === "settings" ? (
        <SettingsScreen initial={settings} onDone={(s) => { setSettings(s); setScreen(house ? "capture" : "houses"); }} />
      ) : screen === "houses" || !house ? (
        <HousesScreen settings={settings} onPick={(h) => { setHouse(h); setScreen("capture"); }} onSettings={() => setScreen("settings")} />
      ) : (
        <CaptureScreen settings={settings} house={house} onChangeHouse={() => setScreen("houses")} onSettings={() => setScreen("settings")} />
      )}
    </SafeAreaView>
    </SafeAreaProvider>
  );
}
