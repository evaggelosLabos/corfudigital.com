import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from "react-native";
import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import { apiBaseKey, lastLocationKey, LOCATION_TASK, profileKey, tokenKey } from "./locationTask";

const DEFAULT_API = process.env.EXPO_PUBLIC_ERP_API_URL ?? "https://erp.gtsystems.gr/goto";
type Profile = { driverName: string; vehicle: string };

export default function App() {
  const [apiBase, setApiBase] = useState(DEFAULT_API);
  const [code, setCode] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tracking, setTracking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [lastSent, setLastSent] = useState("");

  useEffect(() => {
    void (async () => {
      const [savedBase, savedProfile, savedLast, active] = await Promise.all([
        SecureStore.getItemAsync(apiBaseKey), SecureStore.getItemAsync(profileKey),
        SecureStore.getItemAsync(lastLocationKey), Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false),
      ]);
      if (savedBase) setApiBase(savedBase);
      if (savedProfile) setProfile(JSON.parse(savedProfile) as Profile);
      if (savedLast) setLastSent(savedLast);
      setTracking(active);
    })();
  }, []);

  const pairApp = async () => {
    if (!apiBase.trim()) { setMessage("Enter your ERP address first."); return; }
    if (code.replace(/[^0-9a-f]/gi, "").length !== 18) { setMessage("Enter the 18-character code from Fleet & crew."); return; }
    setBusy(true); setMessage("");
    try {
      const normalizedBase = apiBase.trim().replace(/\/$/, "");
      const response = await fetch(`${normalizedBase}/api/driver-app/pair`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await response.json() as { token?: string; driverName?: string; vehicle?: string; error?: string };
      if (!response.ok || !data.token) throw new Error(data.error ?? "Could not connect this app.");
      const nextProfile = { driverName: data.driverName ?? "Driver", vehicle: data.vehicle ?? "Assigned vehicle" };
      await Promise.all([
        SecureStore.setItemAsync(apiBaseKey, normalizedBase), SecureStore.setItemAsync(tokenKey, data.token),
        SecureStore.setItemAsync(profileKey, JSON.stringify(nextProfile)),
      ]);
      setApiBase(normalizedBase); setProfile(nextProfile); setCode("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not connect. Check the code and internet connection.");
    } finally { setBusy(false); }
  };

  const startShift = async () => {
    setBusy(true); setMessage("");
    try {
      const foreground = await Location.requestForegroundPermissionsAsync();
      if (!foreground.granted) throw new Error("Allow location access to start sharing your vehicle position.");
      const background = await Location.requestBackgroundPermissionsAsync();
      if (!background.granted) throw new Error("Allow background location so the ERP keeps receiving updates while your screen is off.");
      await SecureStore.setItemAsync(apiBaseKey, apiBase.trim().replace(/\/$/, ""));
      await Location.startLocationUpdatesAsync(LOCATION_TASK, {
        accuracy: Location.Accuracy.Balanced,
        distanceInterval: 0,
        timeInterval: 30000,
        foregroundService: {
          notificationTitle: "Corfu Digital · Βάρδια ενεργή",
          notificationBody: "Κοινοποιείται η θέση του οχήματος στο ERP.",
          notificationColor: "#5D8FF7",
          killServiceOnDestroy: false,
        },
      });
      setTracking(true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Location sharing could not start.");
    } finally { setBusy(false); }
  };

  const stopShift = () => Alert.alert("End location sharing?", "The ERP will stop receiving this vehicle’s location until you start another shift.", [
    { text: "Keep sharing", style: "cancel" },
    { text: "End shift", style: "destructive", onPress: () => { void Location.stopLocationUpdatesAsync(LOCATION_TASK).then(() => setTracking(false)); } },
  ]);

  const disconnect = () => Alert.alert("Unpair this device?", "Ask a manager to create a new code if you want to connect again.", [
    { text: "Cancel", style: "cancel" },
    { text: "Unpair", style: "destructive", onPress: () => { void (async () => {
      if (tracking) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
      await Promise.all([SecureStore.deleteItemAsync(tokenKey), SecureStore.deleteItemAsync(profileKey)]);
      setProfile(null); setTracking(false);
    })(); } },
  ]);

  return <View style={styles.screen}>
    <StatusBar barStyle="light-content" />
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.brandRow}><View style={styles.brandIcon}><Text style={styles.brandC}>C</Text><View style={styles.brandDot}/></View><View><Text style={styles.brandTitle}>corfu<Text style={styles.brandAccent}>digital</Text></Text><Text style={styles.brandSub}>DRIVER APP</Text></View><View style={[styles.liveBadge, tracking ? styles.liveOn : styles.liveOff]}><View style={[styles.liveDot, tracking && styles.liveDotOn]}/><Text style={styles.liveLabel}>{tracking ? "LIVE" : "OFF"}</Text></View></View>
      <View style={styles.heading}><Text style={styles.eyebrow}>ΟΔΗΓΟΣ · CORFU DIGITAL</Text><Text style={styles.title}>{profile ? "Η βάρδιά σου." : "Σύνδεση με το ERP."}</Text><Text style={styles.subtitle}>{profile ? "Μοιράσου τη θέση του οχήματος μόνο όσο εργάζεσαι." : "Σύνδεσε αυτή τη συσκευή με τον οδηγό και το όχημά σου."}</Text></View>

      {profile ? <>
        <View style={styles.assignmentCard}><Text style={styles.cardLabel}>ΑΝΑΘΕΣΗ</Text><Text style={styles.driverName}>{profile.driverName}</Text><Text style={styles.vehicleName}>{profile.vehicle}</Text></View>
        <View style={[styles.statusCard, tracking ? styles.statusActive : styles.statusIdle]}>
          <View style={styles.statusIcon}><Text style={styles.statusIconText}>{tracking ? "●" : "○"}</Text></View>
          <View style={styles.statusCopy}><Text style={styles.statusTitle}>{tracking ? "Η θέση κοινοποιείται" : "Η κοινοποίηση είναι σε παύση"}</Text><Text style={styles.statusSub}>{tracking ? "Η οθόνη μπορεί να μείνει κλειστή. Ένδειξη λειτουργίας εμφανίζεται στις ειδοποιήσεις." : "Ξεκίνα τη βάρδια για να εμφανιστεί το όχημα στον χάρτη του ERP."}</Text></View>
        </View>
        {lastSent ? <Text style={styles.lastSent}>Τελευταία θέση που στάλθηκε: {new Date(lastSent).toLocaleTimeString("el-GR", { hour: "2-digit", minute: "2-digit" })}</Text> : null}
        <Pressable disabled={busy} onPress={tracking ? stopShift : startShift} style={({ pressed }) => [styles.primaryButton, tracking && styles.stopButton, pressed && styles.pressed, busy && styles.disabled]}>
          {busy ? <ActivityIndicator color="#071126"/> : <Text style={[styles.primaryText, tracking && styles.stopText]}>{tracking ? "Τέλος βάρδιας" : "Έναρξη βάρδιας"}</Text>}
        </Pressable>
        {message ? <Text style={styles.error}>{message}</Text> : null}
        <Pressable onPress={disconnect} style={styles.linkButton}><Text style={styles.linkText}>Αποσύνδεση συσκευής</Text></Pressable>
      </> : <>
        <View style={styles.formCard}><Text style={styles.cardLabel}>ΔΙΕΥΘΥΝΣΗ ERP</Text><TextInput value={apiBase} onChangeText={setApiBase} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://erp.example.gr" placeholderTextColor="#7588A4" style={styles.input}/><Text style={[styles.cardLabel,styles.codeLabel]}>ΚΩΔΙΚΟΣ ΣΥΝΔΕΣΗΣ</Text><TextInput value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={20} placeholder="000000-000000-000000" placeholderTextColor="#7588A4" style={[styles.input,styles.codeInput]}/><Text style={styles.helper}>Ο υπεύθυνος θα σου δώσει έναν προσωρινό κωδικό από το Fleet & crew. Χρησιμοποιείται μία φορά.</Text></View>
        {message ? <Text style={styles.error}>{message}</Text> : null}
        <Pressable disabled={busy} onPress={() => void pairApp()} style={({ pressed }) => [styles.primaryButton,pressed && styles.pressed,busy && styles.disabled]}>{busy ? <ActivityIndicator color="#071126"/> : <Text style={styles.primaryText}>Σύνδεση συσκευής</Text>}</Pressable>
        <View style={styles.privacy}><Text style={styles.privacyTitle}>Η τοποθεσία κοινοποιείται μόνο στη βάρδια</Text><Text style={styles.privacyText}>Το GPS ξεκινά μόνο αφού πατήσεις «Έναρξη βάρδιας». Μπορείς να σταματήσεις την κοινοποίηση οποιαδήποτε στιγμή.</Text></View>
      </>}
      <View style={styles.footer}><Text style={styles.footerText}>CORFU DIGITAL · BUSINESS OS</Text><Text style={styles.footerNote}>Η θέση χρειάζεται ενεργό GPS και σύνδεση internet.</Text></View>
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  screen:{flex:1,backgroundColor:"#070D19"},content:{flexGrow:1,paddingHorizontal:24,paddingTop:24,paddingBottom:36,maxWidth:560,width:"100%",alignSelf:"center"},
  brandRow:{flexDirection:"row",alignItems:"center",gap:12,marginBottom:38},brandIcon:{width:46,height:46,borderRadius:14,borderWidth:1,borderColor:"#3C5D91",backgroundColor:"#172C4E",alignItems:"center",justifyContent:"center"},brandC:{fontSize:24,fontWeight:"800",color:"#DCE8FF"},brandDot:{position:"absolute",width:7,height:7,borderRadius:4,right:6,top:6,backgroundColor:"#8AB5FF"},brandTitle:{fontSize:17,fontWeight:"800",letterSpacing:-.5,color:"#EDF4FF"},brandAccent:{color:"#8AB5FF"},brandSub:{fontSize:9,fontWeight:"700",letterSpacing:2,color:"#A7BAD4",marginTop:3},liveBadge:{marginLeft:"auto",flexDirection:"row",alignItems:"center",gap:7,paddingHorizontal:11,paddingVertical:8,borderRadius:30,borderWidth:1},liveOn:{backgroundColor:"#12233D",borderColor:"#3C5D91"},liveOff:{backgroundColor:"#0E1B32",borderColor:"#294469"},liveDot:{width:7,height:7,borderRadius:4,backgroundColor:"#60748E"},liveDotOn:{backgroundColor:"#74CB8A"},liveLabel:{fontSize:10,fontWeight:"800",letterSpacing:1,color:"#C3D8FF"},
  heading:{marginBottom:24},eyebrow:{fontSize:10,fontWeight:"800",letterSpacing:1.2,color:"#8AB5FF",marginBottom:9},title:{fontSize:31,fontWeight:"800",letterSpacing:-1,color:"#EDF4FF"},subtitle:{fontSize:14,lineHeight:21,color:"#A7BAD4",marginTop:9},cardLabel:{fontSize:10,fontWeight:"800",letterSpacing:1.1,color:"#A7BAD4"},assignmentCard:{padding:20,borderRadius:17,borderWidth:1,borderColor:"#294469",backgroundColor:"#0E1B32",marginBottom:14},driverName:{fontSize:21,fontWeight:"700",color:"#EDF4FF",marginTop:10},vehicleName:{fontSize:14,color:"#A7BAD4",marginTop:4},
  statusCard:{flexDirection:"row",alignItems:"flex-start",gap:14,padding:18,borderRadius:16,borderWidth:1,marginBottom:13},statusActive:{backgroundColor:"#12233D",borderColor:"#3C5D91"},statusIdle:{backgroundColor:"#0E1B32",borderColor:"#294469"},statusIcon:{width:34,height:34,borderRadius:11,backgroundColor:"#203B68",alignItems:"center",justifyContent:"center"},statusIconText:{fontSize:16,color:"#8AB5FF"},statusCopy:{flex:1},statusTitle:{fontSize:14,fontWeight:"700",color:"#EDF4FF"},statusSub:{fontSize:12,lineHeight:18,color:"#A7BAD4",marginTop:5},lastSent:{fontSize:11,color:"#A7BAD4",marginBottom:14},
  formCard:{padding:20,borderRadius:17,borderWidth:1,borderColor:"#294469",backgroundColor:"#0E1B32"},input:{height:50,borderRadius:11,borderWidth:1,borderColor:"#294469",backgroundColor:"#091426",paddingHorizontal:14,color:"#EDF4FF",fontSize:14,marginTop:9},codeLabel:{marginTop:22},codeInput:{fontWeight:"800",letterSpacing:2},helper:{fontSize:11,lineHeight:17,color:"#A7BAD4",marginTop:11},primaryButton:{height:54,borderRadius:13,alignItems:"center",justifyContent:"center",marginTop:17,backgroundColor:"#8AB5FF",shadowColor:"#2563EB",shadowOpacity:.22,shadowRadius:15,elevation:3},stopButton:{backgroundColor:"#172C4E",borderWidth:1,borderColor:"#3C5D91",shadowOpacity:0},primaryText:{fontSize:15,fontWeight:"800",color:"#071126"},stopText:{color:"#DCE8FF"},pressed:{transform:[{scale:.99}],opacity:.9},disabled:{opacity:.65},error:{fontSize:12,lineHeight:18,color:"#F3B1A8",marginTop:12},linkButton:{alignSelf:"center",padding:14,marginTop:7},linkText:{fontSize:12,fontWeight:"600",color:"#A7BAD4"},privacy:{padding:16,borderRadius:13,backgroundColor:"#0E1B32",borderWidth:1,borderColor:"#203B68",marginTop:20},privacyTitle:{fontSize:12,fontWeight:"700",color:"#DCE8FF"},privacyText:{fontSize:11,lineHeight:17,color:"#A7BAD4",marginTop:6},footer:{marginTop:"auto",paddingTop:34,alignItems:"center"},footerText:{fontSize:9,fontWeight:"800",letterSpacing:1.4,color:"#7588A4"},footerNote:{fontSize:10,color:"#7588A4",marginTop:5,textAlign:"center"},
});
