import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import * as TaskManager from "expo-task-manager";

export const LOCATION_TASK = "corfu-digital-driver-location";
export const apiBaseKey = "driver-api-base";
export const tokenKey = "driver-access-token";
export const profileKey = "driver-profile";
export const lastLocationKey = "driver-last-upload";

export async function uploadLocation(location: Location.LocationObject) {
  const [apiBase, token] = await Promise.all([
    SecureStore.getItemAsync(apiBaseKey),
    SecureStore.getItemAsync(tokenKey),
  ]);
  if (!apiBase || !token) return false;
  const response = await fetch(`${apiBase.replace(/\/$/, "")}/api/driver-app/location`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      accuracyM: location.coords.accuracy,
      speedMps: location.coords.speed !== null && location.coords.speed >= 0 ? location.coords.speed : null,
      headingDeg: location.coords.heading !== null && location.coords.heading >= 0 ? location.coords.heading : null,
      recordedAt: new Date(location.timestamp).toISOString(),
    }),
  });
  if (!response.ok) return false;
  await SecureStore.setItemAsync(lastLocationKey, new Date(location.timestamp).toISOString());
  return true;
}

TaskManager.defineTask(LOCATION_TASK, async ({ data, error }) => {
  if (error || !data) return;
  const locations = (data as { locations?: Location.LocationObject[] }).locations;
  const location = locations?.at(-1);
  if (!location) return;
  try { await uploadLocation(location); } catch { /* the next GPS update retries when the network returns */ }
});
