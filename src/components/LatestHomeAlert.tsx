import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTimeTheme } from "../context/TimeThemeContext";
const API = Platform.OS === "android" ? process.env.EXPO_PUBLIC_ANDROID_API_BASE_URL : process.env.EXPO_PUBLIC_API_BASE_URL;
// Confirm this path against the ScoolFools alerts controller before release.
const ALERT_PATH = "/api/alerts";
type AlertItem = { _id?: string; id?: string; title?: string; description?: string; message?: string; status?: string; is_published?: boolean; is_active?: boolean; created_at?: string; createdAt?: string; published_at?: string };
const timestamp = (a: AlertItem) => Date.parse(a.published_at || a.created_at || a.createdAt || "") || 0;
export default function LatestHomeAlert({ refreshKey = 0 }: { refreshKey?: number }) {
    const focused = useIsFocused();
    const { mode } = useTimeTheme();
    const [alert, setAlert] = useState<AlertItem | null>(null);
    const shown = useRef(new Set<string>());
    const progress = useRef(new Animated.Value(0)).current;
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const generation = useRef(0);
    const close = () => {
        if (timer.current) clearTimeout(timer.current);
        Animated.timing(progress,{toValue:0,duration:220,useNativeDriver:true}).start(({finished})=>{if(finished)setAlert(null);});
    };
    useEffect(() => {
        if (!focused || !API) return;
        const version = ++generation.current;
        const controller = new AbortController();
        const load = async () => {
            try {
                const response = await fetch(`${API}${ALERT_PATH}`, {signal:controller.signal});
                if (!response.ok) return;
                const body = await response.json();
                const items: AlertItem[] = Array.isArray(body) ? body : Array.isArray(body.data) ? body.data : Array.isArray(body.alerts) ? body.alerts : [];
                const latest = items.filter(a=>a.title && a.status!=="draft" && a.is_published!==false && a.is_active!==false).sort((a,b)=>timestamp(b)-timestamp(a))[0];
                if (!latest || generation.current!==version) return;
                const id = latest._id || latest.id || `${latest.title}-${timestamp(latest)}`;
                if(shown.current.has(id)) return;
                const reduced = await AccessibilityInfo.isReduceMotionEnabled().catch(()=>false);
                if(generation.current!==version) return;
                shown.current.add(id);
                setAlert(latest);
                progress.setValue(0);
                Animated.timing(progress,{toValue:1,duration:reduced?0:340,easing:Easing.out(Easing.cubic),useNativeDriver:true}).start();
                timer.current=setTimeout(close,5000);
            } catch (error) { if(!controller.signal.aborted) console.warn("Home alert unavailable",error); }
        };
        void load();
        return ()=>{generation.current++;controller.abort();if(timer.current)clearTimeout(timer.current);progress.stopAnimation();setAlert(null);};
    },[focused,refreshKey,progress]);
    if(!alert || !focused)return null;
    const dark=mode!=="day";
    return <View pointerEvents="box-none" style={styles.overlay}><Animated.View accessibilityLiveRegion="polite" style={[styles.card,{backgroundColor:dark?"#101827":"#FFFFFF",borderColor:dark?"#22D3EE":"#06B6D4",opacity:progress,transform:[{translateX:progress.interpolate({inputRange:[0,1],outputRange:[340,0]})}]}]}>
        <Ionicons name="notifications" size={19} color="#F97316"/>
        <View style={{flex:1}}><Text numberOfLines={2} style={[styles.title,{color:dark?"#FFFFFF":"#07111F"}]}>{alert.title}</Text>{!!(alert.description||alert.message)&&<Text numberOfLines={3} style={[styles.body,{color:dark?"#CBD5E1":"#475569"}]}>{alert.description||alert.message}</Text>}</View>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Dismiss alert" onPress={close} hitSlop={8}><Ionicons name="close" size={20} color={dark?"#CBD5E1":"#475569"}/></TouchableOpacity>
    </Animated.View></View>;
}
const styles=StyleSheet.create({overlay:{position:"absolute",top:8,right:12,left:12,zIndex:9999,alignItems:"flex-end"},card:{width:300,maxWidth:"100%",borderWidth:1,borderRadius:13,padding:12,flexDirection:"row",alignItems:"flex-start",gap:9,elevation:12,shadowColor:"#000",shadowOpacity:.22,shadowRadius:9,shadowOffset:{width:0,height:4}},title:{fontFamily:"Rajdhani_700Bold",fontSize:17,lineHeight:20},body:{fontSize:12,lineHeight:16,marginTop:3}});
