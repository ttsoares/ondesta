import { StyleSheet } from "react-native";

// Dark (black background), high-contrast, big touch targets (≥ 48 dp): used standing in a house, often in poor light.
// Text contrast on black: fg 19:1, error 7.6:1, ok 12:1; white on button colours ≥ 6.5:1.
export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000", paddingTop: 8, paddingHorizontal: 16 },
  title: { fontSize: 22, fontWeight: "600", color: "#f5f5f5", marginBottom: 12 },
  label: { fontSize: 16, color: "#f5f5f5", marginTop: 12, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: "#8a8a8a", borderRadius: 6, padding: 10, fontSize: 18, color: "#f5f5f5" },
  button: { minHeight: 48, borderRadius: 6, backgroundColor: "#1d4ed8", justifyContent: "center", alignItems: "center", paddingHorizontal: 14 },
  buttonText: { color: "#fff", fontSize: 18, fontWeight: "600" },
  disabled: { backgroundColor: "#4b5563" },
  secondary: { backgroundColor: "#262626" },
  secondaryText: { color: "#f5f5f5", fontSize: 16 },
  error: { color: "#f87171", fontSize: 16, marginVertical: 8 },
  ok: { color: "#4ade80", fontSize: 16, marginVertical: 8 },
  banner: { backgroundColor: "#b91c1c", color: "#fff", fontSize: 18, padding: 12, borderRadius: 6, marginBottom: 8 },
});
