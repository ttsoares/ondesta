import { StyleSheet } from "react-native";

// Light, high-contrast, big touch targets (≥ 48 dp): used standing in a house, often in poor light.
export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff", paddingTop: 8, paddingHorizontal: 16 },
  title: { fontSize: 22, fontWeight: "600", color: "#111", marginBottom: 12 },
  label: { fontSize: 16, color: "#111", marginTop: 12, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: "#777", borderRadius: 6, padding: 10, fontSize: 18, color: "#111" },
  button: { minHeight: 48, borderRadius: 6, backgroundColor: "#1d4ed8", justifyContent: "center", alignItems: "center", paddingHorizontal: 14 },
  buttonText: { color: "#fff", fontSize: 18, fontWeight: "600" },
  disabled: { backgroundColor: "#9ca3af" },
  secondary: { backgroundColor: "#e5e7eb" },
  secondaryText: { color: "#111", fontSize: 16 },
  error: { color: "#b91c1c", fontSize: 16, marginVertical: 8 },
  ok: { color: "#15803d", fontSize: 16, marginVertical: 8 },
  banner: { backgroundColor: "#b91c1c", color: "#fff", fontSize: 18, padding: 12, borderRadius: 6, marginBottom: 8 },
});
