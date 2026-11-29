import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { ping, saveSettings, type Settings } from "../lib/api";
import { ui } from "../lib/ui";

export function SettingsScreen({ initial, onDone }: { initial: Settings; onDone: (s: Settings) => void }) {
  const [url, setUrl] = useState(initial.url);
  const [token, setToken] = useState(initial.token);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const s = { url: url.trim(), token: token.trim() };
    setBusy(true);
    setError("");
    try {
      await ping(s); // only keep settings that actually reach the notebook
      await saveSettings(s);
      onDone(s);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={ui.screen}>
      <Text style={ui.title} accessibilityRole="header">Configurações</Text>
      <Text style={ui.label}>Endereço do notebook</Text>
      <TextInput style={ui.input} value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" accessibilityLabel="Endereço do notebook" />
      <Text style={ui.label}>Token</Text>
      <TextInput style={ui.input} value={token} onChangeText={setToken} autoCapitalize="none" autoCorrect={false} secureTextEntry accessibilityLabel="Token" />
      {error ? <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text> : null}
      <Pressable style={[ui.button, { marginTop: 16 }, busy && ui.disabled]} disabled={busy} onPress={save} accessibilityRole="button">
        <Text style={ui.buttonText}>{busy ? "Testando…" : "Salvar e testar"}</Text>
      </Pressable>
    </View>
  );
}
