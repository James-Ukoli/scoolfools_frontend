import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { getCollegeLogo } from "../../assets/data/collegeLogos";
import { useTimeTheme } from "../context/TimeThemeContext";

const API = Platform.OS === "android" ? process.env.EXPO_PUBLIC_ANDROID_API_BASE_URL : process.env.EXPO_PUBLIC_API_BASE_URL;
const SPORTS = [
    { key: "college-chess", label: "College Chess", emoji: "♟️", color: "#64748B" },
    { key: "basketball", label: "Basketball", emoji: "🏀", color: "#F97316" },
    { key: "football", label: "Football", emoji: "🏈", color: "#16A34A" },
    { key: "volleyball", label: "Volleyball", emoji: "🏐", color: "#DB2777" },
] as const;
type Entry = { rank: number; team_name: string; logo_key?: string | null; record?: string | null };
type Ranking = { entries: Entry[]; period_label?: string; period_number?: number; period_type?: string; status?: string; division?: string };
type Result = { ranking: Ranking | null; failed: boolean };
export default function HomePowerRankings({ refreshKey = 0 }: { refreshKey?: number }) {
    const { mode } = useTimeTheme();
    const dark = mode !== "day";
    const focused = useIsFocused();
    const [results, setResults] = useState<Record<string, Result>>({});
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        if (!focused) return;
        let active = true;
        const controller = new AbortController();
        const load = async () => {
            setLoading(true);
            const pairs = await Promise.all(SPORTS.map(async sport => {
                try {
                    if (!API) throw new Error("Missing API URL");
                    const res = await fetch(`${API}/api/sports-power-rankings/${sport.key}/latest`, { signal: controller.signal });
                    if (res.status === 404) return [sport.key, { ranking: null, failed: false }] as const;
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    const data = await res.json();
                    if (data.success === false) throw new Error(data.message || "Rankings unavailable");
                    const ranking = data.ranking ?? data.item ?? data.data ?? null;
                    return [sport.key, { ranking: ranking && Array.isArray(ranking.entries) && ranking.status !== "draft" ? ranking : null, failed: false }] as const;
                } catch { return [sport.key, { ranking: null, failed: true }] as const; }
            }));
            if (active) { setResults(Object.fromEntries(pairs)); setLoading(false); }
        };
        void load();
        return () => { active = false; controller.abort(); };
    }, [focused, refreshKey]);
    const text = dark ? "#FFFFFF" : "#07111F";
    const muted = dark ? "#94A3B8" : "#64748B";
    const border = dark ? "#1A2634" : "#E2E8F0";
    return <View style={styles.section}>
        <Text style={[styles.heading, { color: text }]}>Power Rankings</Text>
        <View style={styles.accent}/>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={272} snapToAlignment="start" contentContainerStyle={styles.track}>
            {SPORTS.map(sport => {
                const result = results[sport.key];
                const ranking = result?.ranking;
                const entries = (ranking?.entries ?? []).slice().sort((a,b) => a.rank-b.rank).slice(0,3);
                return <View key={sport.key} style={[styles.card,{backgroundColor:dark?"#090D14":"#FFFFFF",borderColor:border}]}>
                    <Text style={[styles.sport,{color:text}]}>{sport.emoji} {sport.label}</Text>
                    <Text style={[styles.period,{color:muted}]}>{ranking?.period_label || (ranking?.period_number ? `${ranking.period_type === "quarter" ? "Q" : "Week "}${ranking.period_number}` : "Latest")}</Text>
                    {entries.length ? entries.map(entry => {
                        const logo = getCollegeLogo(entry.logo_key);
                        return <View key={`${entry.rank}-${entry.team_name}`} style={[styles.row,{borderTopColor:border}]}>
                            <Text style={[styles.rank,{color:entry.rank===1?"#D4A017":entry.rank===2?"#94A3B8":entry.rank===3?"#CD7F32":text}]}>{entry.rank}</Text>
                            {logo ? <Image source={logo} resizeMode="contain" style={styles.logo}/> : <Text style={styles.logoFallback}>🎓</Text>}
                            <View style={{flex:1,minWidth:0}}><Text numberOfLines={2} style={[styles.team,{color:text}]}>{entry.team_name}</Text>{!!entry.record && <Text style={[styles.record,{color:muted}]}>{entry.record}</Text>}</View>
                        </View>;
                    }) : <View style={styles.empty}>{loading ? <ActivityIndicator color={sport.color}/> : <Text style={{color:muted,fontSize:12}}>{result?.failed ? "Rankings unavailable" : "No rankings published yet"}</Text>}</View>}
                </View>;
            })}
        </ScrollView>
    </View>;
}
const styles = StyleSheet.create({section:{marginTop:14,marginBottom:18},heading:{fontSize:23,fontFamily:"Rajdhani_700Bold",marginBottom:8},accent:{width:58,height:3,borderRadius:4,backgroundColor:"#06B6D4",marginBottom:14},track:{gap:12,paddingRight:4},card:{width:260,borderWidth:1,borderRadius:16,padding:12},sport:{fontSize:19,fontFamily:"Rajdhani_700Bold"},period:{fontSize:12,marginBottom:9},row:{flexDirection:"row",alignItems:"center",minHeight:53,borderTopWidth:StyleSheet.hairlineWidth,gap:8},rank:{width:19,fontSize:19,fontFamily:"Rajdhani_700Bold",textAlign:"center"},logo:{width:32,height:32},logoFallback:{width:32,fontSize:21},team:{fontSize:15,fontFamily:"Rajdhani_700Bold",lineHeight:17},record:{fontSize:11},empty:{minHeight:159,alignItems:"center",justifyContent:"center"}});
