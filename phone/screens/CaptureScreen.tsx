import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Image, KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File } from "expo-file-system";
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder } from "expo-audio";
import { ping, saveItem, transcribe, type House, type Settings } from "../lib/api";
import { parsePrice } from "../lib/parsePrice";
import { ui } from "../lib/ui";

const MAX_PHOTOS = 3;
const MAX_SIDE = 1600;
// Refazer/Remover: compact to save vertical space; 36 dp still clears the 24 dp WCAG minimum
const small = { button: { minHeight: 36, paddingHorizontal: 4 }, text: { fontSize: 14 } } as const;

const deleteFile = (uri: string) => {
  try {
    new File(uri).delete();
  } catch {} // already gone: nothing to clean
};

// Camera → resized JPEG (≤1600 px, quality 0.8). Returns null if the owner cancels.
async function takePhoto(): Promise<string | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new Error("Permissão da câmera negada");
  const shot = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 1 });
  if (shot.canceled) return null;
  const { uri, width, height } = shot.assets[0];
  const ctx = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > MAX_SIDE) ctx.resize(width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  const saved = await (await ctx.renderAsync()).saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  deleteFile(uri);
  return saved.uri;
}

type Props = { settings: Settings; house: House; onChangeHouse: () => void; onSettings: () => void };

export function CaptureScreen({ settings, house, onChangeHouse, onSettings }: Props) {
  const [photos, setPhotos] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [reachError, setReachError] = useState<string | null | undefined>(undefined); // undefined = checking
  const [listening, setListening] = useState<"description" | "price" | null>(null);
  const [saving, setSaving] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const priceInput = useRef<ComponentRef<typeof TextInput>>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const fieldY = useRef({ description: 0, price: 0 });
  // Edge-to-edge Android does not resize the window for the keyboard: bring the focused field to the top
  const showField = (f: "description" | "price") => () =>
    setTimeout(() => scroll.current?.scrollTo({ y: fieldY.current[f], animated: true }), 300);
  const micTarget = useRef<"description" | "price">("description");

  // Req 2.1: ping every 5 s; capture is blocked while the notebook is unreachable
  useEffect(() => {
    const check = () => ping(settings).then(() => setReachError(null), (e: Error) => setReachError(e.message));
    check();
    const id = setInterval(check, 5000);
    return () => clearInterval(id);
  }, [settings]);
  const blocked = reachError !== null;

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const applyTranscript = (target: "description" | "price", text: string) => {
    if (target === "description") {
      if (text) setDescription(text); // a new recording replaces the text; nothing heard keeps it
    } else {
      const value = parsePrice(text);
      // not a clean price (e.g. "120g" when "reais" is cut off): offer the first number found, for the owner to confirm
      const guess = text.match(/\d{1,3}(?:\.\d{3})+|\d+/)?.[0].replace(/\./g, "") ?? "";
      setPrice(value ? String(value) : guess);
      if (!value) priceInput.current?.focus(); // Req 2.6: open the number keypad
    }
  };

  // Req 2.4/2.5: hold the mic button to talk, release to stop; the notebook transcribes (Whisper)
  const starting = useRef<Promise<unknown>>(Promise.resolve());
  const startMic = (target: "description" | "price") => (starting.current = beginRecording(target).catch((e: Error) => {
      setListening(null);
      setMessage({ ok: false, text: `Voz: ${e.message}` });
    }));
  const beginRecording = async (target: "description" | "price") => {
    const perm = await AudioModule.requestRecordingPermissionsAsync();
    if (!perm.granted) return setMessage({ ok: false, text: "Permissão do microfone negada" });
    micTarget.current = target;
    setMessage(null);
    setListening(target);
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
  };
  const stopMic = async () => {
    await starting.current.catch(() => {}); // a quick tap releases before recording has started
    if (!recorder.isRecording) return setListening(null);
    const target = micTarget.current;
    await recorder.stop();
    setListening(null);
    const uri = recorder.uri;
    if (!uri) return;
    setTranscribing(true);
    try {
      applyTranscript(target, await transcribe(settings, uri));
    } catch (e) {
      setMessage({ ok: false, text: `Voz: ${(e as Error).message}` });
      if (target === "price") priceInput.current?.focus();
    } finally {
      setTranscribing(false);
      deleteFile(uri);
    }
  };

  const photo = async (replace?: number) => {
    try {
      const uri = await takePhoto();
      if (!uri) return;
      setPhotos((p) => {
        if (replace === undefined) return [...p, uri].slice(0, MAX_PHOTOS);
        deleteFile(p[replace]);
        return p.map((old, i) => (i === replace ? uri : old));
      });
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message });
    }
  };
  const discard = (i: number) => {
    deleteFile(photos[i]);
    setPhotos((p) => p.filter((_, j) => j !== i));
  };

  const priceValue = /^\d+$/.test(price) ? Number(price) : 0;
  const canSave = !blocked && !saving && photos.length > 0 && description.trim() !== "" && priceValue > 0; // Req 2.8

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      await saveItem(settings, { houseId: house._id, description: description.trim(), price: priceValue, photos });
      photos.forEach(deleteFile); // Req 2.12: nothing stays on the phone after a confirmed save
      setPhotos([]);
      setDescription("");
      setPrice("");
      setMessage({ ok: true, text: "Item salvo ✓" });
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message }); // Req 2.11: form stays intact
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
    <ScrollView ref={scroll} style={ui.screen} contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
      <Text style={[ui.title, { fontSize: 18, marginBottom: 8 }]} accessibilityRole="header">{house.name}</Text>
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
        <Pressable style={[ui.button, ui.secondary, { flex: 1 }]} onPress={onChangeHouse} accessibilityRole="button"><Text style={ui.secondaryText}>Trocar casa</Text></Pressable>
        <Pressable style={[ui.button, ui.secondary]} onPress={onSettings} accessibilityRole="button" accessibilityLabel="Configurações"><Text style={ui.secondaryText}>⚙</Text></Pressable>
      </View>

      {reachError ? <Text style={ui.banner} accessibilityLiveRegion="assertive">{reachError}</Text> : null}
      {reachError === undefined ? <Text style={ui.label}>Procurando o notebook…</Text> : null}

      <View pointerEvents={blocked ? "none" : "auto"} style={{ opacity: blocked ? 0.4 : 1 }}>
        <Text style={ui.label}>Fotos ({photos.length}/{MAX_PHOTOS})</Text>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {photos.map((uri, i) => (
            <View key={uri} style={{ width: 104, gap: 4 }}>
              <Image source={{ uri }} style={{ width: 104, height: 104, borderRadius: 6 }} accessibilityLabel={`Foto ${i + 1}`} />
              <Pressable style={[ui.button, ui.secondary, small.button]} onPress={() => photo(i)} accessibilityRole="button" accessibilityLabel={`Refazer foto ${i + 1}`}><Text style={[ui.secondaryText, small.text]}>Refazer</Text></Pressable>
              <Pressable style={[ui.button, ui.secondary, small.button]} onPress={() => discard(i)} accessibilityRole="button" accessibilityLabel={`Remover foto ${i + 1}`}><Text style={[ui.secondaryText, small.text]}>Remover</Text></Pressable>
            </View>
          ))}
          {photos.length < MAX_PHOTOS ? (
            <Pressable style={[ui.button, { width: 104, height: 104 }]} onPress={() => photo()} accessibilityRole="button" accessibilityLabel="Tirar foto">
              <Text style={ui.buttonText}>+ Foto</Text>
            </Pressable>
          ) : null}
        </View>

        <Text style={ui.label} onLayout={(e) => (fieldY.current.description = e.nativeEvent.layout.y)}>Descrição</Text>
        <TextInput style={[ui.input, { lineHeight: 24, height: 2 * 24 + 20, textAlignVertical: "top" }]} multiline numberOfLines={2} value={description} onChangeText={setDescription} onFocus={showField("description")} accessibilityLabel="Descrição" />
        <Pressable
          style={[ui.button, { marginTop: 8 }, listening === "description" && { backgroundColor: "#b91c1c" }]}
          onPressIn={() => startMic("description")}
          onPressOut={stopMic}
          disabled={listening === "price" || transcribing}
          accessibilityRole="button"
          accessibilityLabel="Segure para ditar a descrição"
        >
          <Text style={[ui.buttonText, { fontSize: 16 }]} numberOfLines={1} adjustsFontSizeToFit>{listening === "description" ? "Ouvindo… solte para parar" : transcribing ? "Transcrevendo…" : "🎤 Segure e fale a descrição"}</Text>
        </Pressable>

        <Text style={ui.label} onLayout={(e) => (fieldY.current.price = e.nativeEvent.layout.y)}>Preço (R$, inteiro)</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TextInput ref={priceInput} style={[ui.input, { flex: 1 }]} value={price} onChangeText={(t) => setPrice(t.replace(/\D/g, ""))} keyboardType="number-pad" onFocus={showField("price")} accessibilityLabel="Preço em reais" />
          <Pressable
            style={[ui.button, listening === "price" && { backgroundColor: "#b91c1c" }]}
            onPressIn={() => startMic("price")}
            onPressOut={stopMic}
            disabled={listening === "description" || transcribing}
            accessibilityRole="button"
            accessibilityLabel="Segure para falar o preço"
          >
            <Text style={ui.buttonText}>{listening === "price" ? "Ouvindo…" : "🎤 Preço"}</Text>
          </Pressable>
        </View>

        {message ? <Text style={message.ok ? ui.ok : ui.error} accessibilityLiveRegion="polite">{message.text}</Text> : null}

        <Pressable style={[ui.button, { marginTop: 16 }, !canSave && ui.disabled]} disabled={!canSave} onPress={save} accessibilityRole="button" accessibilityState={{ disabled: !canSave }}>
          <Text style={ui.buttonText}>{saving ? "Enviando…" : "Salvar"}</Text>
        </Pressable>
      </View>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}
