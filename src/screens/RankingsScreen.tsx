import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {

    ActivityIndicator,
    Animated,
    AccessibilityInfo,

    Image,

    Platform,

    RefreshControl,

    ScrollView,

    StyleSheet,

    Text,

    TouchableOpacity,

    View,

} from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";

import DraggableFlatList, { RenderItemParams } from "react-native-draggable-flatlist";

import { SafeAreaView } from "react-native-safe-area-context";

import {

    Rajdhani_600SemiBold,

    Rajdhani_700Bold,

    useFonts,

} from "@expo-google-fonts/rajdhani";



import RankingsLeaderCard from "../components/RankingsLeaderCard";

import { getCollegeLogo } from "../../assets/data/collegeLogos";

import { useTimeTheme } from "../context/TimeThemeContext";



type Sport =

    | "college-chess"

    | "basketball"

    | "football"

    | "volleyball";



type ApiSport =

    | "college-chess"

    | "basketball"

    | "football"

    | "volleyball";



type Cadence = "weekly" | "quarterly";

type PeriodType = "week" | "quarter";



type RankingEntry = {

    rank: number;

    previous_rank?: number | null;

    team_name: string;

    logo_key?: string | null;

    record?: string | null;

    note?: string | null;

};



type SportsRanking = {

    _id: string;

    sport: string;

    division?: string | null;

    season: string;

    cadence: Cadence;

    period_type: PeriodType;

    period_number: number;

    period_label?: string | null;

    title?: string | null;

    description?: string | null;

    entries: RankingEntry[];

    status?: "draft" | "published";

    is_season_final?: boolean;

    published_at?: string | null;

    createdAt?: string;

    updatedAt?: string;

};



type RankingApiResponse = {

    success?: boolean;

    ranking?: SportsRanking | null;

    item?: SportsRanking | null;

    data?: SportsRanking | null;

    message?: string;

    used_fallback?: boolean;

    requested_period?: number;

    returned_period?: number;

};


type Post = {
    _id: string;
    title: string;
    summary?: string | null;
    cover_image_url?: string | null;
    created_at?: string;
    published_at?: string | null;
    category: string;
    content_type: string;
    slug: string;
};

type PostsApiResponse = {
    data?: Post[];
    posts?: Post[];
    success?: boolean;
    message?: string;
};



type MovementType = "up" | "down" | "same" | "new";



type Movement = {

    type: MovementType;

    label: string;

};



type Theme = {

    page: string;

    card: string;

    cardAlt: string;

    border: string;

    borderSoft: string;

    text: string;

    muted: string;

    subtle: string;

    tab: string;

    tabBorder: string;

    activeTab: string;

    activeTabText: string;

    toggle: string;

    arrow: string;

    arrowDisabled: string;

    goldRow: string;

    silverRow: string;

    bronzeRow: string;

    errorBackground: string;

    errorBorder: string;

    errorText: string;

};



const API_BASE =

    Platform.OS === "android"

        ? process.env.EXPO_PUBLIC_ANDROID_API_BASE_URL

        : process.env.EXPO_PUBLIC_API_BASE_URL;



const API_PATH = "/api/sports-power-rankings";

const ACCENT = "#06B6D4";

const RECENT_ARTICLE_LIMIT = 10;

function getPostDate(post: Post) {
    return post.published_at || post.created_at || "";
}

function formatTimeAgo(dateString?: string | null) {
    if (!dateString) return "";

    const postDate = new Date(dateString);
    if (Number.isNaN(postDate.getTime())) return "";

    const differenceMs = Date.now() - postDate.getTime();
    const minutes = Math.floor(differenceMs / 1000 / 60);
    const hours = Math.floor(differenceMs / 1000 / 60 / 60);
    const days = Math.floor(differenceMs / 1000 / 60 / 60 / 24);

    if (minutes < 60) return `${Math.max(minutes, 1)}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days <= 6) return `${days}d ago`;

    return postDate.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
    });
}

function getCategoryStyle(category: string) {
    switch (category) {
        case "Basketball":
            return { backgroundColor: "#7C2D12", borderColor: "#FB923C" };
        case "Football":
            return { backgroundColor: "#14532D", borderColor: "#4ADE80" };
        case "Volleyball":
            return { backgroundColor: "#4C1D95", borderColor: "#C084FC" };
        case "Chess":
            return { backgroundColor: "#1E3A5F", borderColor: "#38BDF8" };
        default:
            return { backgroundColor: "#164E63", borderColor: ACCENT };
    }
}

function getCategoryEmoji(category: string) {
    switch (category) {
        case "Basketball":
            return "🏀";
        case "Football":
            return "🏈";
        case "Volleyball":
            return "🏐";
        case "Chess":
            return "♟";
        default:
            return "🏆";
    }
}



/**

 * This lets the UI continue using the simple "football" value while the

 * backend receives "college-football".

 *

 * If your backend enum uses a different exact value, change only this map.

 */

const API_SPORT_MAP: Record<Sport, ApiSport> = {

    "college-chess": "college-chess",

    basketball: "basketball",

    football: "football",

    volleyball: "volleyball",

};



type SportOption = {

    label: string;

    value: Sport;

    icon: string;

};



const DEFAULT_SPORT_OPTIONS: SportOption[] = [

    { label: "Chess", value: "college-chess", icon: "♟" },

    { label: "Basketball", value: "basketball", icon: "🏀" },

    { label: "Football", value: "football", icon: "🏈" },

    { label: "Volleyball", value: "volleyball", icon: "🏐" },

];



// Selected sport chips have their own colors in both day and night modes.
const ACTIVE_SPORT_COLORS: Record<Sport, { background: string; text: string }> = {
    "college-chess": { background: "#000000", text: "#FFFFFF" },
    basketball: { background: "#F97316", text: "#FFFFFF" },
    football: { background: "#39FF14", text: "#000000" },
    volleyball: { background: "#FF1493", text: "#FFFFFF" },
};

const SPORT_ORDER_STORAGE_KEY = "@scoolfools_rankings_sport_order_v1";



const LIGHT_THEME: Theme = {

    page: "#F7F9FC",

    card: "#FFFFFF",

    cardAlt: "#F4F7FA",

    border: "#DDE4EC",

    borderSoft: "#E8EDF3",

    text: "#101318",

    muted: "#667085",

    subtle: "#98A2B3",

    tab: "#FFFFFF",

    tabBorder: "#D5DEE8",

    activeTab: ACCENT,

    activeTabText: "#061014",

    toggle: "#FFFFFF",

    arrow: "#EAF7FA",

    arrowDisabled: "#F1F4F7",

    goldRow: "#FFFBEA",

    silverRow: "#F8FAFC",

    bronzeRow: "#FFF7F0",

    errorBackground: "#FFF2F2",

    errorBorder: "#FFC5C5",

    errorText: "#D92D20",

};



const DARK_THEME: Theme = {

    page: "#000000",

    card: "#070B11",

    cardAlt: "#0B1119",

    border: "#1A2634",

    borderSoft: "#172330",

    text: "#FFFFFF",

    muted: "#9AA6B6",

    subtle: "#6F7B8A",

    tab: "#080C13",

    tabBorder: "#253041",

    activeTab: ACCENT,

    activeTabText: "#041014",

    toggle: "#080D15",

    arrow: "#101824",

    arrowDisabled: "#0B1119",

    goldRow: "rgba(250,204,21,0.055)",

    silverRow: "rgba(203,213,225,0.045)",

    bronzeRow: "rgba(249,115,22,0.05)",

    errorBackground: "rgba(255,92,92,0.08)",

    errorBorder: "rgba(255,92,92,0.45)",

    errorText: "#FF8B8B",

};



function extractRanking(payload: RankingApiResponse): SportsRanking | null {

    return payload?.ranking ?? payload?.item ?? payload?.data ?? null;

}



function getMovement(entry: RankingEntry): Movement {

    if (

        entry.previous_rank === null ||

        entry.previous_rank === undefined ||

        entry.previous_rank <= 0

    ) {

        return {

            type: "new",

            label: "NEW",

        };

    }



    const difference = entry.previous_rank - entry.rank;



    if (difference > 0) {

        return {

            type: "up",

            label: `↑ ${difference}`,

        };

    }



    if (difference < 0) {

        return {

            type: "down",

            label: `↓ ${Math.abs(difference)}`,

        };

    }



    return {

        type: "same",

        label: "—",

    };

}



function getPeriodLabel(ranking: SportsRanking | null): string {

    if (!ranking) return "Latest";



    if (ranking.period_label?.trim()) {

        return ranking.period_label.trim();

    }



    if (ranking.period_type === "quarter") {

        return `Q${ranking.period_number} ${ranking.season}`;

    }



    return `Week ${ranking.period_number}`;

}



function getSportTitle(sport: Sport): string {

    return DEFAULT_SPORT_OPTIONS.find((item) => item.value === sport)?.label ?? "Rankings";

}



function getRankColor(rank: number, isDark: boolean): string {

    if (rank === 1) return "#F2C400";

    if (rank === 2) return isDark ? "#E2E8F0" : "#667085";

    if (rank === 3) return "#F0782A";

    return isDark ? "#FFFFFF" : "#101318";

}



function RankingRow({

    entry,

    theme,

    isDark,

}: {

    entry: RankingEntry;

    theme: Theme;

    isDark: boolean;

}) {

    const logoSource = getCollegeLogo(entry.logo_key);

    const movement = getMovement(entry);



    const rowBackground =

        entry.rank === 1

            ? theme.goldRow

            : entry.rank === 2

                ? theme.silverRow

                : entry.rank === 3

                    ? theme.bronzeRow

                    : theme.card;



    const rankColor = getRankColor(entry.rank, isDark);



    const movementColors =

        movement.type === "up"

            ? {

                text: "#20C900",

                border: isDark

                    ? "rgba(57,255,20,0.45)"

                    : "rgba(32,201,0,0.38)",

                background: isDark

                    ? "rgba(57,255,20,0.08)"

                    : "rgba(32,201,0,0.07)",

            }

            : movement.type === "down"

                ? {

                    text: "#F04438",

                    border: isDark

                        ? "rgba(255,76,76,0.45)"

                        : "rgba(240,68,56,0.34)",

                    background: isDark

                        ? "rgba(255,76,76,0.08)"

                        : "rgba(240,68,56,0.06)",

                }

                : movement.type === "new"

                    ? {

                        text: ACCENT,

                        border: "rgba(6,182,212,0.45)",

                        background: "rgba(6,182,212,0.08)",

                    }

                    : {

                        text: theme.muted,

                        border: theme.border,

                        background: theme.cardAlt,

                    };



    return (

        <View

            style={[

                styles.rankRow,

                {

                    backgroundColor: rowBackground,

                    borderBottomColor: theme.borderSoft,

                },

            ]}

        >

            <Text style={[styles.rankNumber, { color: rankColor }]}>

                {entry.rank}

            </Text>



            <View style={styles.logoWrap}>

                {logoSource ? (

                    <Image

                        source={logoSource}

                        style={styles.collegeLogo}

                        resizeMode="contain"

                    />

                ) : (

                    <View

                        style={[

                            styles.logoFallback,

                            {

                                backgroundColor: theme.cardAlt,

                                borderColor: theme.border,

                            },

                        ]}

                    >

                        <Text style={styles.logoFallbackText}>🎓</Text>

                    </View>

                )}

            </View>



            <View style={styles.teamInfo}>

                <Text

                    style={[

                        styles.teamName,

                        {

                            color:

                                entry.rank <= 3

                                    ? rankColor

                                    : theme.text,

                        },

                    ]}

                    numberOfLines={1}

                >

                    {entry.team_name}

                </Text>



                {!!entry.record && (

                    <Text

                        style={[styles.recordText, { color: theme.muted }]}

                        numberOfLines={1}

                    >

                        {entry.record}

                    </Text>

                )}

            </View>



            <View

                style={[

                    styles.movementBadge,

                    {

                        backgroundColor: movementColors.background,

                        borderColor: movementColors.border,

                    },

                ]}

            >

                <Text

                    style={[

                        styles.movementText,

                        {

                            color: movementColors.text,

                            fontSize: movement.type === "new" ? 10.5 : 12.5,

                        },

                    ]}

                >

                    {movement.label}

                </Text>

            </View>

        </View>

    );

}



export default function RankingsScreen({ navigation }: any) {

    const scrollRef = useRef<ScrollView>(null);
    const requestVersion = useRef(0);
    const periodBusy = useRef(false);
    const reveal = useRef(new Animated.Value(1)).current;
    const [reduceMotion, setReduceMotion] = useState(true);
    const [historyEnds, setHistoryEnds] = useState({ previous: false, next: false });
    useEffect(() => {
        let active = true;
        AccessibilityInfo.isReduceMotionEnabled().then(value => {
            if (active) setReduceMotion(value);
        }).catch(() => { });
        const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
        return () => { active = false; subscription.remove(); };
    }, []);



    const { isDark } = useTimeTheme();

    const theme = isDark ? DARK_THEME : LIGHT_THEME;



    const [fontsLoaded] = useFonts({

        Rajdhani_600SemiBold,

        Rajdhani_700Bold,

    });



    const [selectedSport, setSelectedSport] =

        useState<Sport>("college-chess");



    const [sportOptions, setSportOptions] =

        useState<SportOption[]>(DEFAULT_SPORT_OPTIONS);



    const [ranking, setRanking] = useState<SportsRanking | null>(null);

    const [latestPeriod, setLatestPeriod] = useState<number | null>(null);

    const [recentArticles, setRecentArticles] = useState<Post[]>([]);
    const [articlesLoading, setArticlesLoading] = useState(true);
    const [articlesError, setArticlesError] = useState("");



    const [loading, setLoading] = useState(true);

    const [refreshing, setRefreshing] = useState(false);

    const [changingPeriod, setChangingPeriod] = useState(false);

    const [error, setError] = useState("");



    useEffect(() => {
        reveal.stopAnimation();
        if (!ranking || loading || reduceMotion) {
            reveal.setValue(1);
            return;
        }
        reveal.setValue(0);
        const animation = Animated.timing(reveal, {
            toValue: 1, duration: 420, useNativeDriver: true,
        });
        animation.start();
        return () => animation.stop();
    }, [ranking?._id, loading, reduceMotion, reveal]);

    const periodLabel = useMemo(() => getPeriodLabel(ranking), [ranking]);



    const sortedEntries = useMemo(() => {

        return (ranking?.entries ?? [])

            .slice()

            .sort((a, b) => a.rank - b.rank);

    }, [ranking]);



    const leader = sortedEntries[0] ?? null;

    const remainingEntries = sortedEntries.slice(1);



    useEffect(() => {

        let mounted = true;



        const loadSportOrder = async () => {

            try {

                const saved = await AsyncStorage.getItem(

                    SPORT_ORDER_STORAGE_KEY

                );



                if (!saved) return;



                const order = JSON.parse(saved);



                if (!Array.isArray(order)) return;



                const validSports = DEFAULT_SPORT_OPTIONS.map(

                    (item) => item.value

                );



                const isValid =

                    order.length === validSports.length &&

                    order.every((value) =>

                        validSports.includes(value as Sport)

                    ) &&

                    new Set(order).size === validSports.length;



                if (!isValid) return;



                const nextOrder = order

                    .map((value) =>

                        DEFAULT_SPORT_OPTIONS.find(

                            (item) => item.value === value

                        )

                    )

                    .filter(Boolean) as SportOption[];



                if (mounted) {

                    setSportOptions(nextOrder);

                }

            } catch (storageError) {

                console.warn(

                    "Could not load rankings sport order:",

                    storageError

                );

            }

        };



        loadSportOrder();



        return () => {

            mounted = false;

        };

    }, []);



    const saveSportOrder = useCallback(

        async (nextOrder: SportOption[]) => {

            setSportOptions(nextOrder);



            try {

                await AsyncStorage.setItem(

                    SPORT_ORDER_STORAGE_KEY,

                    JSON.stringify(

                        nextOrder.map((item) => item.value)

                    )

                );

            } catch (storageError) {

                console.warn(

                    "Could not save rankings sport order:",

                    storageError

                );

            }

        },

        []

    );



    const fetchJson = useCallback(

        async (url: string): Promise<RankingApiResponse> => {

            const response = await fetch(url);

            const contentType = response.headers.get("content-type") ?? "";



            if (!contentType.includes("application/json")) {

                const body = await response.text();



                throw new Error(

                    response.ok

                        ? "The server returned an invalid response."

                        : `Request failed (${response.status}). ${body.slice(0, 80)}`

                );

            }



            const payload: RankingApiResponse = await response.json();



            if (!response.ok || payload.success === false) {

                throw new Error(payload.message || "Could not load rankings.");

            }



            return payload;

        },

        []

    );



    const fetchRecentArticles = useCallback(
        async (showLoader = true) => {
            if (!API_BASE) {
                setRecentArticles([]);
                setArticlesError("API URL is missing.");
                setArticlesLoading(false);
                return;
            }

            try {
                if (showLoader) {
                    setArticlesLoading(true);
                }

                setArticlesError("");

                const response = await fetch(`${API_BASE}/api/posts`);
                const contentType = response.headers.get("content-type") ?? "";

                if (!contentType.includes("application/json")) {
                    const body = await response.text();

                    throw new Error(
                        response.ok
                            ? "The server returned an invalid response."
                            : `Request failed (${response.status}). ${body.slice(0, 80)}`
                    );
                }

                const payload: PostsApiResponse = await response.json();

                if (!response.ok || payload.success === false) {
                    throw new Error(
                        payload.message || "Could not load recent sports articles."
                    );
                }

                const responsePosts = Array.isArray(payload.data)
                    ? payload.data
                    : Array.isArray(payload.posts)
                        ? payload.posts
                        : [];

                const nextArticles = responsePosts
                    .filter((post) => post.content_type === "sports")
                    .sort((a, b) => {
                        const dateA = new Date(getPostDate(a)).getTime();
                        const dateB = new Date(getPostDate(b)).getTime();

                        return dateB - dateA;
                    })
                    .slice(0, RECENT_ARTICLE_LIMIT);

                setRecentArticles(nextArticles);
            } catch (requestError) {
                if (showLoader) {
                    setRecentArticles([]);
                }

                setArticlesError(
                    requestError instanceof Error
                        ? requestError.message
                        : "Could not load recent sports articles."
                );
            } finally {
                if (showLoader) {
                    setArticlesLoading(false);
                }
            }
        },
        []
    );

    const fetchLatestRanking = useCallback(async (sport: Sport, showMainLoader = true) => {
        const version = ++requestVersion.current;
        periodBusy.current = false;
        setChangingPeriod(false);
        setHistoryEnds({ previous: false, next: false });
        if (showMainLoader) setLoading(true);
        setError("");
        try {
            if (!API_BASE) throw new Error("API URL is missing.");
            const payload = await fetchJson(`${API_BASE}${API_PATH}/${API_SPORT_MAP[sport]}/latest`);
            if (version !== requestVersion.current) return;
            const nextRanking = extractRanking(payload);
            setRanking(nextRanking);
            setLatestPeriod(nextRanking?.period_number ?? null);
        } catch (requestError) {
            if (version !== requestVersion.current) return;
            setRanking(null);
            setLatestPeriod(null);
            setError(requestError instanceof Error ? requestError.message : "Could not load rankings.");
        } finally {
            if (version === requestVersion.current) setLoading(false);
        }
    }, [fetchJson]);

    const fetchRankingPeriod = useCallback(async (direction: -1 | 1) => {
        if (!API_BASE || !ranking || periodBusy.current) return;
        const version = ++requestVersion.current;
        periodBusy.current = true;
        setChangingPeriod(true);
        setError("");
        const current = ranking.period_number;
        const upper = latestPeriod ?? (ranking.period_type === "quarter" ? 4 : 53);
        const apiSport = API_SPORT_MAP[selectedSport];
        try {
            for (let period = current + direction; period >= 1 && period <= upper; period += direction) {
                if (version !== requestVersion.current) return;
                const params = `season=${encodeURIComponent(ranking.season)}${ranking.division ? `&division=${encodeURIComponent(ranking.division)}` : ""}`;
                const response = await fetch(`${API_BASE}${API_PATH}/${apiSport}/period/${period}?${params}`);
                if (version !== requestVersion.current) return;
                if (response.status === 404) continue;
                if (!response.headers.get("content-type")?.includes("application/json")) {
                    throw new Error(`Invalid rankings response (${response.status}).`);
                }
                const payload: RankingApiResponse = await response.json();
                if (version !== requestVersion.current) return;
                if (!response.ok || payload.success === false) {
                    if (/no (?:published )?rankings?|not found/i.test(payload.message ?? "") && response.status < 500 && (response.ok || response.status === 400)) continue;
                    throw new Error(payload.message || `Could not load rankings (${response.status}).`);
                }
                const candidate = extractRanking(payload);
                if (!candidate || candidate.status === "draft" || candidate._id === ranking._id ||
                    candidate.sport !== ranking.sport || candidate.season !== ranking.season ||
                    (candidate.division ?? null) !== (ranking.division ?? null) ||
                    candidate.period_type !== ranking.period_type || candidate.period_number !== period) continue;
                setRanking(candidate);
                setHistoryEnds({ previous: false, next: false });
                scrollRef.current?.scrollTo({ y: 0, animated: !reduceMotion });
                return;
            }
            if (version === requestVersion.current) {
                setHistoryEnds(old => ({ ...old, [direction === -1 ? "previous" : "next"]: true }));
            }
        } catch (requestError) {
            if (version === requestVersion.current) setError(requestError instanceof Error ? requestError.message : "Could not load ranking history.");
        } finally {
            if (version === requestVersion.current) {
                periodBusy.current = false;
                setChangingPeriod(false);
            }
        }
    }, [ranking, latestPeriod, selectedSport, reduceMotion]);

    useEffect(() => () => { requestVersion.current += 1; }, []);

    useEffect(() => {

        fetchLatestRanking(selectedSport);

    }, [fetchLatestRanking, selectedSport]);

    useEffect(() => {
        fetchRecentArticles();
    }, [fetchRecentArticles]);



    const handleSportChange = (sport: Sport) => {

        if (sport === selectedSport) return;



        requestVersion.current += 1;
        periodBusy.current = false;
        setChangingPeriod(false);
        setLoading(true);
        setSelectedSport(sport);

        setRanking(null);

        setLatestPeriod(null);

        setError("");



        scrollRef.current?.scrollTo({ y: 0, animated: true });

    };



    const onRefresh = useCallback(async () => {

        setRefreshing(true);

        try {
            await Promise.all([
                fetchLatestRanking(selectedSport, false),
                fetchRecentArticles(false),
            ]);
        } finally {
            setRefreshing(false);
        }

    }, [fetchLatestRanking, fetchRecentArticles, selectedSport]);



    const goToPreviousPeriod = () => {

        if (!ranking) return;

        fetchRankingPeriod(-1);

    };



    const goToNextPeriod = () => {

        if (!ranking) return;

        fetchRankingPeriod(1);

    };



    const previousDisabled =

        !ranking ||

        changingPeriod ||

        historyEnds.previous ||
        ranking.period_number <= 1;



    const nextDisabled =

        !ranking ||

        changingPeriod ||

        historyEnds.next ||
        (latestPeriod !== null && ranking.period_number >= latestPeriod) ||

        (ranking.period_type === "quarter" && ranking.period_number >= 4);



    const renderRankings = () => {

        if (loading) {

            return (

                <View

                    style={[

                        styles.stateCard,

                        {

                            backgroundColor: theme.card,

                            borderColor: theme.border,

                        },

                    ]}

                >

                    <View style={{ width: "100%", gap: 12 }}>
                        {[0, 1, 2].map(index => (
                            <View key={index} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                                <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: theme.cardAlt }} />
                                <View style={{ flex: 1, gap: 6 }}>
                                    <View style={{ width: "78%", height: 10, borderRadius: 5, backgroundColor: theme.borderSoft }} />
                                    <View style={{ width: "40%", height: 7, borderRadius: 4, backgroundColor: theme.cardAlt }} />
                                </View>
                                <ActivityIndicator size="small" color={ACCENT} animating={index === 0} />
                            </View>
                        ))}
                    </View>

                </View>

            );

        }



        if (error && !ranking) {

            return (

                <View

                    style={[

                        styles.stateCard,

                        {

                            backgroundColor: theme.card,

                            borderColor: theme.border,

                        },

                    ]}

                >

                    <Text style={[styles.errorTitle, { color: theme.text }]}>

                        Rankings unavailable

                    </Text>



                    <Text style={[styles.errorText, { color: theme.errorText }]}>

                        {error}

                    </Text>



                    <TouchableOpacity

                        activeOpacity={0.85}

                        style={styles.retryButton}

                        onPress={() => fetchLatestRanking(selectedSport)}

                    >

                        <Text style={styles.retryButtonText}>Try again</Text>

                    </TouchableOpacity>

                </View>

            );

        }



        if (!ranking || !sortedEntries.length || !leader) {

            return (

                <View

                    style={[

                        styles.stateCard,

                        {

                            backgroundColor: theme.card,

                            borderColor: theme.border,

                        },

                    ]}

                >

                    <Text style={[styles.emptyTitle, { color: theme.text }]}>

                        No {getSportTitle(selectedSport)} rankings yet

                    </Text>

                </View>

            );

        }



        return (

            <>

                {!!error && (

                    <View

                        style={[

                            styles.inlineError,

                            {

                                backgroundColor: theme.errorBackground,

                                borderColor: theme.errorBorder,

                            },

                        ]}

                    >

                        <Text

                            style={[

                                styles.inlineErrorText,

                                { color: theme.errorText },

                            ]}

                        >

                            {error}

                        </Text>

                    </View>

                )}



                <RankingsLeaderCard

                    entry={leader}

                    sport={selectedSport}

                    theme={theme}

                    isDark={isDark}

                    logoSource={getCollegeLogo(leader.logo_key)}

                />



                {!!remainingEntries.length && (

                    <View

                        style={[

                            styles.rankingsCard,

                            {

                                backgroundColor: theme.card,

                                borderColor: theme.border,

                            },

                        ]}

                    >

                        {remainingEntries.map((entry) => (

                            <RankingRow

                                key={`${ranking._id}-${entry.rank}-${entry.team_name}`}

                                entry={entry}

                                theme={theme}

                                isDark={isDark}

                            />

                        ))}

                    </View>

                )}

            </>

        );

    };



    const renderRecentArticles = () => {
        if (articlesLoading) {
            return (
                <View
                    style={[
                        styles.articleStateCard,
                        {
                            backgroundColor: theme.card,
                            borderColor: theme.border,
                        },
                    ]}
                >
                    <ActivityIndicator size="small" color={ACCENT} />
                </View>
            );
        }

        if (articlesError && !recentArticles.length) {
            return (
                <View
                    style={[
                        styles.articleStateCard,
                        {
                            backgroundColor: theme.card,
                            borderColor: theme.border,
                        },
                    ]}
                >
                    <Text style={[styles.articleErrorTitle, { color: theme.text }]}>
                        Recent sports stories unavailable
                    </Text>

                    <Text style={[styles.articleErrorText, { color: theme.muted }]}>
                        {articlesError}
                    </Text>
                </View>
            );
        }

        return (
            <View style={styles.recentArticlesSection}>
                <View style={styles.recentArticlesHeader}>
                    <View>
                        <Text style={styles.recentArticlesEyebrow}>
                            SPORTS
                        </Text>
                        <Text
                            style={[
                                styles.recentArticlesTitle,
                                { color: theme.text },
                            ]}
                        >
                            Latest Stories
                        </Text>
                    </View>


                </View>

                {!!articlesError && (
                    <Text
                        style={[
                            styles.articleInlineError,
                            { color: theme.errorText },
                        ]}
                    >
                        {articlesError}
                    </Text>
                )}

                {!recentArticles.length ? (
                    <View
                        style={[
                            styles.articleStateCard,
                            {
                                backgroundColor: theme.card,
                                borderColor: theme.border,
                            },
                        ]}
                    >
                        <Text
                            style={[
                                styles.articleErrorTitle,
                                { color: theme.text },
                            ]}
                        >
                            No sports articles yet
                        </Text>
                    </View>
                ) : (
                    recentArticles.map((post, index) => (
                        <TouchableOpacity
                            key={post._id}
                            activeOpacity={0.86}
                            onPress={() =>
                                navigation.navigate("ArticleScreen", {
                                    slug: post.slug,
                                })
                            }
                            style={[
                                styles.articleRow,
                                {
                                    backgroundColor: theme.card,
                                    borderColor: theme.border,
                                    marginBottom:
                                        index === recentArticles.length - 1
                                            ? 0
                                            : 10,
                                },
                            ]}
                        >
                            {post.cover_image_url ? (
                                <Image
                                    source={{ uri: post.cover_image_url }}
                                    style={styles.articleImage}
                                    resizeMode="cover"
                                />
                            ) : (
                                <View
                                    style={[
                                        styles.articleImageFallback,
                                        { backgroundColor: theme.cardAlt },
                                    ]}
                                >
                                    <Text style={styles.articleFallbackEmoji}>
                                        {getCategoryEmoji(post.category)}
                                    </Text>
                                </View>
                            )}

                            <View style={styles.articleContent}>
                                <Text
                                    style={[
                                        styles.articleTitle,
                                        { color: theme.text },
                                    ]}
                                    numberOfLines={2}
                                >
                                    {post.title}
                                </Text>

                                {!!post.summary && (
                                    <Text
                                        style={[
                                            styles.articleSummary,
                                            { color: theme.muted },
                                        ]}
                                        numberOfLines={2}
                                    >
                                        {post.summary}
                                    </Text>
                                )}

                                <View style={styles.articleMetaRow}>
                                    <View
                                        style={[
                                            styles.categoryBadge,
                                            getCategoryStyle(post.category),
                                        ]}
                                    >
                                        <Text style={styles.categoryBadgeText}>
                                            {post.category}
                                        </Text>
                                    </View>

                                    <Text
                                        style={[
                                            styles.articleTime,
                                            { color: theme.muted },
                                        ]}
                                    >
                                        {formatTimeAgo(getPostDate(post))}
                                    </Text>
                                </View>
                            </View>
                        </TouchableOpacity>
                    ))
                )}
            </View>
        );
    };

    if (!fontsLoaded) {

        return (

            <SafeAreaView

                edges={["left", "right"]}

                style={[styles.safeArea, { backgroundColor: theme.page }]}

            >



                <View style={styles.fullPageLoader}>

                    <ActivityIndicator size="small" color={ACCENT} />

                </View>

            </SafeAreaView>

        );

    }



    return (

        <SafeAreaView

            edges={["left", "right"]}

            style={[styles.safeArea, { backgroundColor: theme.page }]}

        >



            <ScrollView

                ref={scrollRef}

                style={[styles.container, { backgroundColor: theme.page }]}

                contentContainerStyle={styles.contentContainer}

                showsVerticalScrollIndicator={false}

                refreshControl={

                    <RefreshControl

                        refreshing={refreshing}

                        onRefresh={onRefresh}

                        tintColor={ACCENT}

                        colors={[ACCENT]}

                        progressBackgroundColor={theme.card}

                    />

                }

            >

                <View style={styles.sportPrioritySection}>

                    <Text

                        style={[

                            styles.priorityHint,

                            { color: theme.muted },

                        ]}

                    >

                        Hold and drag a sport to change your order

                    </Text>



                    <DraggableFlatList

                        horizontal

                        data={sportOptions}

                        keyExtractor={(item) => item.value}

                        showsHorizontalScrollIndicator={false}

                        activationDistance={8}

                        contentContainerStyle={styles.sportTabs}

                        onDragEnd={({ data }) => {

                            saveSportOrder(data);

                        }}

                        renderItem={({

                            item: sport,

                            drag,

                            isActive,

                        }: RenderItemParams<SportOption>) => {

                            const active =

                                selectedSport === sport.value;



                            return (

                                <TouchableOpacity

                                    activeOpacity={0.85}

                                    onPress={() =>

                                        handleSportChange(sport.value)

                                    }

                                    onLongPress={drag}

                                    delayLongPress={180}

                                    disabled={isActive}

                                    style={[

                                        styles.sportTab,

                                        {

                                            backgroundColor: active

                                                ? ACTIVE_SPORT_COLORS[sport.value].background

                                                : theme.tab,

                                            borderColor: active

                                                ? ACTIVE_SPORT_COLORS[sport.value].background

                                                : theme.tabBorder,

                                            opacity: isActive

                                                ? 0.9

                                                : 1,

                                        },

                                        isActive &&

                                        styles.sportTabDragging,

                                    ]}

                                >

                                    <Text style={[styles.sportTabIcon, sport.value === "college-chess" && active ? { color: "#22D3EE" } : null]}>

                                        {sport.icon}

                                    </Text>



                                    <Text

                                        style={[

                                            styles.sportTabText,

                                            {

                                                color: active

                                                    ? ACTIVE_SPORT_COLORS[sport.value].text

                                                    : theme.text,

                                            },

                                        ]}

                                    >

                                        {sport.label}

                                    </Text>



                                    <Text

                                        style={[

                                            styles.dragHandle,

                                            {

                                                color: active

                                                    ? ACTIVE_SPORT_COLORS[sport.value].text

                                                    : theme.subtle,

                                            },

                                        ]}

                                    >

                                        ⋮⋮

                                    </Text>

                                </TouchableOpacity>

                            );

                        }}

                    />

                </View>



                <View

                    style={[

                        styles.periodCard,

                        {

                            backgroundColor: theme.toggle,

                            borderColor: theme.border,

                        },

                    ]}

                >

                    <TouchableOpacity

                        activeOpacity={0.8}

                        disabled={previousDisabled}

                        style={[

                            styles.periodArrowButton,

                            {

                                backgroundColor: previousDisabled

                                    ? theme.arrowDisabled

                                    : theme.arrow,

                                borderColor: theme.border,

                            },

                            previousDisabled && styles.disabledControl,

                        ]}

                        onPress={goToPreviousPeriod}

                    >

                        <Text

                            style={[

                                styles.periodArrowText,

                                {

                                    color: previousDisabled

                                        ? theme.subtle

                                        : ACCENT,

                                },

                            ]}

                        >

                            ‹

                        </Text>

                    </TouchableOpacity>



                    <Text style={[styles.periodTitle, { color: theme.text }]}>

                        {periodLabel}

                    </Text>



                    <TouchableOpacity

                        activeOpacity={0.8}

                        disabled={nextDisabled}

                        style={[

                            styles.periodArrowButton,

                            {

                                backgroundColor: nextDisabled

                                    ? theme.arrowDisabled

                                    : theme.arrow,

                                borderColor: theme.border,

                            },

                            nextDisabled && styles.disabledControl,

                        ]}

                        onPress={goToNextPeriod}

                    >

                        {changingPeriod ? (

                            <ActivityIndicator size="small" color={ACCENT} />

                        ) : (

                            <Text

                                style={[

                                    styles.periodArrowText,

                                    {

                                        color: nextDisabled

                                            ? theme.subtle

                                            : ACCENT,

                                    },

                                ]}

                            >

                                ›

                            </Text>

                        )}

                    </TouchableOpacity>

                </View>
                <Animated.View style={{
                    opacity: reveal,
                    transform: [{ translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
                }}>
                    {renderRankings()}
                </Animated.View>
                {renderRecentArticles()}

            </ScrollView>

        </SafeAreaView>

    );

}



const styles = StyleSheet.create({

    safeArea: {

        flex: 1,

    },



    container: {

        flex: 1,

    },



    contentContainer: {

        paddingHorizontal: 14,

        paddingTop: 8,

        paddingBottom: 105,

    },



    fullPageLoader: {

        flex: 1,

        alignItems: "center",

        justifyContent: "center",

    },



    sportPrioritySection: {

        marginBottom: 8,

    },



    priorityHint: {

        fontSize: 10.5,

        lineHeight: 13,

        fontFamily: "Rajdhani_600SemiBold",

        letterSpacing: 0.15,

        marginBottom: 5,

        paddingHorizontal: 2,

    },



    sportTabs: {

        gap: 7,

        paddingBottom: 2,

        paddingRight: 12,

    },



    sportTab: {

        height: 38,

        paddingHorizontal: 13,

        borderRadius: 19,

        borderWidth: 1,

        flexDirection: "row",

        alignItems: "center",

        justifyContent: "center",

        gap: 6,

    },



    sportTabIcon: {

        fontSize: 15,

    },



    sportTabText: {

        fontSize: 14.5,

        fontFamily: "Rajdhani_700Bold",

        letterSpacing: 0.1,

    },



    dragHandle: {

        fontSize: 13,

        lineHeight: 15,

        fontFamily: "Rajdhani_700Bold",

        marginLeft: 1,

        opacity: 0.75,

    },



    sportTabDragging: {

        transform: [{ scale: 1.04 }],

    },



    periodCard: {

        height: 48,

        borderRadius: 16,

        borderWidth: 1,

        paddingHorizontal: 8,

        flexDirection: "row",

        alignItems: "center",

        justifyContent: "space-between",

        marginBottom: 9,

    },



    periodArrowButton: {

        width: 34,

        height: 34,

        borderRadius: 17,

        borderWidth: 1,

        alignItems: "center",

        justifyContent: "center",

    },



    disabledControl: {

        opacity: 0.55,

    },



    periodArrowText: {

        fontSize: 27,

        lineHeight: 28,

        fontFamily: "Rajdhani_700Bold",

        marginTop: -2,

    },



    periodTitle: {

        fontSize: 17,

        fontFamily: "Rajdhani_700Bold",

        letterSpacing: 0.25,

    },



    rankingsCard: {

        overflow: "hidden",

        borderRadius: 16,

        borderWidth: 1,

    },



    rankRow: {

        minHeight: 57,

        flexDirection: "row",

        alignItems: "center",

        paddingHorizontal: 8,

        paddingVertical: 5,

        borderBottomWidth: StyleSheet.hairlineWidth,

    },



    rankNumber: {

        width: 25,

        fontSize: 15,

        textAlign: "center",

        fontFamily: "Rajdhani_700Bold",

    },



    logoWrap: {

        width: 36,

        height: 36,

        marginLeft: 4,

        marginRight: 8,

        alignItems: "center",

        justifyContent: "center",

    },



    collegeLogo: {

        width: 34,

        height: 34,

    },



    logoFallback: {

        width: 32,

        height: 32,

        borderRadius: 10,

        borderWidth: 1,

        alignItems: "center",

        justifyContent: "center",

    },



    logoFallbackText: {

        fontSize: 19,

    },



    teamInfo: {

        flex: 1,

        minWidth: 0,

        paddingRight: 6,

    },



    teamName: {

        fontSize: 15.5,

        lineHeight: 17,

        fontFamily: "Rajdhani_700Bold",

        letterSpacing: 0.1,

    },



    recordText: {

        fontSize: 10.5,

        lineHeight: 12,

        fontFamily: "Rajdhani_600SemiBold",

        marginTop: 1,

    },



    movementBadge: {

        minWidth: 40,

        height: 23,

        borderRadius: 12,

        paddingHorizontal: 7,

        borderWidth: 1,

        alignItems: "center",

        justifyContent: "center",

    },



    movementText: {

        fontFamily: "Rajdhani_700Bold",

    },



    recentArticlesSection: {
        marginTop: 20,
    },

    recentArticlesHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-end",
        marginBottom: 12,
        paddingHorizontal: 2,
    },

    recentArticlesEyebrow: {
        color: ACCENT,
        fontSize: 11,
        fontFamily: "Rajdhani_700Bold",
        letterSpacing: 1.15,
        marginBottom: 1,
    },

    recentArticlesTitle: {
        fontSize: 23,
        lineHeight: 26,
        fontFamily: "Rajdhani_700Bold",
        letterSpacing: 0.25,
    },

    articleCount: {
        minWidth: 31,
        height: 27,
        borderRadius: 14,
        borderWidth: 1,
        paddingHorizontal: 8,
        textAlign: "center",
        textAlignVertical: "center",
        fontSize: 12,
        lineHeight: 25,
        fontFamily: "Rajdhani_700Bold",
        overflow: "hidden",
    },

    articleRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        minHeight: 104,
        borderRadius: 16,
        borderWidth: 1,
        padding: 9,
    },

    articleImage: {
        width: 91,
        height: 91,
        borderRadius: 13,
        marginRight: 11,
        backgroundColor: "#111827",
    },

    articleImageFallback: {
        width: 91,
        height: 91,
        borderRadius: 13,
        marginRight: 11,
        alignItems: "center",
        justifyContent: "center",
    },

    articleFallbackEmoji: {
        fontSize: 31,
    },

    articleContent: {
        flex: 1,
        minHeight: 91,
        justifyContent: "space-between",
        paddingVertical: 1,
    },

    articleTitle: {
        fontSize: 17,
        lineHeight: 19,
        fontFamily: "Rajdhani_700Bold",
        letterSpacing: 0.15,
    },

    articleSummary: {
        fontSize: 11.5,
        lineHeight: 15,
        fontFamily: "Rajdhani_600SemiBold",
        marginTop: 3,
        marginBottom: 5,
    },

    articleMetaRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 7,
        marginTop: 5,
    },

    categoryBadge: {
        borderRadius: 999,
        borderWidth: 1,
        paddingHorizontal: 7,
        paddingVertical: 3,
    },

    categoryBadgeText: {
        color: "#FFFFFF",
        fontSize: 9.5,
        fontFamily: "Rajdhani_700Bold",
        letterSpacing: 0.25,
    },

    articleTime: {
        fontSize: 10.5,
        fontFamily: "Rajdhani_700Bold",
    },

    articleStateCard: {
        minHeight: 120,
        borderRadius: 16,
        borderWidth: 1,
        paddingHorizontal: 20,
        paddingVertical: 22,
        alignItems: "center",
        justifyContent: "center",
    },

    articleErrorTitle: {
        fontSize: 17,
        fontFamily: "Rajdhani_700Bold",
        textAlign: "center",
    },

    articleErrorText: {
        fontSize: 12,
        lineHeight: 16,
        fontFamily: "Rajdhani_600SemiBold",
        textAlign: "center",
        marginTop: 5,
    },

    articleInlineError: {
        fontSize: 11.5,
        lineHeight: 15,
        fontFamily: "Rajdhani_600SemiBold",
        marginBottom: 9,
        paddingHorizontal: 2,
    },

    stateCard: {

        minHeight: 145,

        borderRadius: 16,

        borderWidth: 1,

        paddingHorizontal: 22,

        paddingVertical: 24,

        alignItems: "center",

        justifyContent: "center",

    },



    emptyTitle: {

        fontSize: 18,

        fontFamily: "Rajdhani_700Bold",

        textAlign: "center",

    },



    errorTitle: {

        fontSize: 18,

        fontFamily: "Rajdhani_700Bold",

        textAlign: "center",

        marginBottom: 5,

    },



    errorText: {

        fontSize: 12.5,

        lineHeight: 17,

        fontFamily: "Rajdhani_600SemiBold",

        textAlign: "center",

    },



    retryButton: {

        minWidth: 104,

        height: 37,

        borderRadius: 19,

        backgroundColor: ACCENT,

        alignItems: "center",

        justifyContent: "center",

        marginTop: 14,

        paddingHorizontal: 16,

    },



    retryButtonText: {

        color: "#041014",

        fontSize: 14.5,

        fontFamily: "Rajdhani_700Bold",

    },



    inlineError: {

        borderRadius: 10,

        borderWidth: 1,

        paddingHorizontal: 10,

        paddingVertical: 7,

        marginBottom: 8,

    },



    inlineErrorText: {

        fontSize: 12,

        lineHeight: 16,

        fontFamily: "Rajdhani_600SemiBold",

        textAlign: "center",

    },

});
