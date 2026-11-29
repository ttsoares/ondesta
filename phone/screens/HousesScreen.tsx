import { useEffect, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { getHouses, saveLastHouse, type House, type Settings } from "../lib/api";
import { ui } from "../lib/ui";

export function HousesScreen(props: { settings: Settings; onPick: (h: House) => void; onSettings: () => void }) {
  const [houses, setHouses] = useState<House[] | null>(null);
  const [error, setError] = useState("");

  const load = () => {
    setError("");
    getHouses(props.settings).then(setHouses, (e: Error) => setError(e.message));
  };
  useEffect(load, [props.settings]);

  const pick = async (h: House) => {
    await saveLastHouse(h); // Req 2.2: remember the last house
    props.onPick(h);
  };

  return (
    <View style={ui.screen}>
      <Text style={ui.title} accessibilityRole="header">Escolha a casa</Text>
      {error ? (
        <>
          <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text>
          <Pressable style={ui.button} onPress={load} accessibilityRole="button">
            <Text style={ui.buttonText}>Tentar de novo</Text>
          </Pressable>
        </>
      ) : houses?.length === 0 ? (
        <Text style={ui.label}>Nenhuma casa. Cadastre as casas no notebook.</Text>
      ) : (
        <FlatList
          data={houses ?? []}
          keyExtractor={(h) => h._id}
          renderItem={({ item }) => (
            <Pressable style={[ui.button, ui.secondary, { marginBottom: 8, alignItems: "flex-start" }]} onPress={() => pick(item)} accessibilityRole="button">
              <Text style={ui.secondaryText}>{item.name}</Text>
            </Pressable>
          )}
        />
      )}
      <Pressable style={[ui.button, ui.secondary, { marginVertical: 16 }]} onPress={props.onSettings} accessibilityRole="button">
        <Text style={ui.secondaryText}>Configurações</Text>
      </Pressable>
    </View>
  );
}
