// Task 0 spike: does offline pt-BR speech work on the LG K51s (Android 11)?
// Shows raw transcripts so we can see how "cento e vinte reais" comes back.
import { useState } from "react";
import { Button, ScrollView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";

export default function App() {
  const [listening, setListening] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const add = (line: string) => setLog((l) => [line, ...l]);

  useSpeechRecognitionEvent("start", () => setListening(true));
  useSpeechRecognitionEvent("end", () => setListening(false));
  useSpeechRecognitionEvent("result", (e) => {
    if (e.isFinal) add("OK: " + e.results.map((r) => JSON.stringify(r.transcript)).join(" | "));
  });
  useSpeechRecognitionEvent("error", (e) => add(`ERRO: ${e.error} — ${e.message}`));

  const start = async () => {
    const p = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!p.granted) return add("ERRO: permissão do microfone negada");
    ExpoSpeechRecognitionModule.start({
      lang: "pt-BR",
      requiresOnDeviceRecognition: true, // Android 11: only sets EXTRA_PREFER_OFFLINE
      maxAlternatives: 3,
    });
  };

  return (
    <View style={s.root}>
      <Text style={s.info}>
        disponível: {String(ExpoSpeechRecognitionModule.isRecognitionAvailable())}
        {"  "}on-device API: {String(ExpoSpeechRecognitionModule.supportsOnDeviceRecognition())}
      </Text>
      <Button
        title={listening ? "Parar" : "Falar"}
        onPress={listening ? () => ExpoSpeechRecognitionModule.stop() : start}
      />
      <ScrollView style={s.log}>
        {log.map((l, i) => (
          <Text key={i} style={s.line} selectable>{l}</Text>
        ))}
      </ScrollView>
      <StatusBar style="auto" />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff", paddingTop: 60, paddingHorizontal: 16, gap: 12 },
  info: { fontSize: 14, color: "#111" },
  log: { flex: 1 },
  line: { fontSize: 18, paddingVertical: 6, color: "#111" },
});
