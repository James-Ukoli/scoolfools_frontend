import React, {
    useCallback,
    useEffect,
    useMemo,
    useState,
    useRef,
} from "react";
import {
    ActivityIndicator,
    Animated,
    AccessibilityInfo,
    FlatList,
    useWindowDimensions,
    Image,
    Platform,
    RefreshControl,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import YoutubePlayer from "react-native-youtube-iframe";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import {
    TimeTheme,
    useTimeTheme,
} from "../context/TimeThemeContext";

type StreamType =
    | "Live"
    | "Podcast"
    | "Video"
    | "Highlight";

type LiveStatus =
    | "upcoming"
    | "live"
    | "ended";

type RawTVItem = {
    _id?: string;
    id?: string;
    title?: string;
    subtitle?: string | null;
    type?: "live" | "podcast" | "video" | "highlight";
    description?: string | null;
    professor_fools_comment?: string | null;
    youtube_url?: string;
    thumbnail_url?: string | null;
    duration?: string | null;
    live_status?: LiveStatus;
    status?: "draft" | "published";
    created_at?: string;
    updated_at?: string;
    createdAt?: string;
    updatedAt?: string;
};

type TVApiResponse =
    | RawTVItem[]
    | {
        success?: boolean;
        data?: RawTVItem[];
    };

type StreamItem = {
    id: string;
    title: string;
    subtitle: string;
    type: StreamType;
    youtubeUrl: string;
    thumbnail: string;
    createdAt: string;
    description: string;
    professorFoolsComment: string;
    liveStatus?: LiveStatus;
    duration?: string;
};

const API_BASE_URL =
    Platform.OS === "android"
        ? process.env.EXPO_PUBLIC_ANDROID_API_BASE_URL
        : process.env.EXPO_PUBLIC_API_BASE_URL;

const CONTENT_HORIZONTAL_PADDING = 16;

const professorFoolsAvatar = require(
    "../../assets/images/profileimages/professorFools.png",
);

const getTheme = (mode: TimeTheme) => {
    if (mode === "day") {
        return {
            mode,
            safeBg: "#FFFFFF",
            bg: "#FFFFFF",
            card: "#FFFFFF",
            card2: "#F8FDFF",
            text: "#07111F",
            subtext: "#334155",
            muted: "#64748B",
            border: "rgba(7,17,31,0.10)",
            cyan: "#06B6D4",
            cyanSoft: "rgba(6,182,212,0.08)",
            purple: "#8B5CF6",
            purpleSoft: "rgba(139,92,246,0.08)",
            yellow: "#FACC15",
            red: "#E11D48",
            shadow: "rgba(15,23,42,0.12)",
        };
    }

    return {
        mode,
        safeBg: "#020617",
        bg: "#020617",
        card: "#07111F",
        card2: "#0B1728",
        text: "#FFFFFF",
        subtext: "#CBD5E1",
        muted: "#94A3B8",
        border: "rgba(255,255,255,0.10)",
        cyan: "#22D3EE",
        cyanSoft: "rgba(34,211,238,0.08)",
        purple: "#C084FC",
        purpleSoft: "rgba(192,132,252,0.08)",
        yellow: "#FACC15",
        red: "#FB7185",
        shadow: "rgba(0,0,0,0.35)",
    };
};

const toDisplayType = (
    type?: RawTVItem["type"],
): StreamType => {
    if (type === "podcast") {
        return "Podcast";
    }

    if (type === "video") {
        return "Video";
    }

    if (type === "highlight") {
        return "Highlight";
    }

    return "Live";
};

const getYoutubeId = (url?: string) => {
    if (!url || typeof url !== "string") {
        return "";
    }

    const match = url.match(
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/live\/|youtube\.com\/shorts\/)([^&?]+)/,
    );

    return match?.[1] || "";
};

const getYoutubeThumbnail = (url?: string) => {
    const youtubeId = getYoutubeId(url);

    if (!youtubeId) {
        return "";
    }

    return `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
};

const getNewestByCreatedAt = (
    items: StreamItem[],
) => {
    return [...items].sort(
        (a, b) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime(),
    );
};

const normalizeTVItem = (
    item: RawTVItem,
    index: number,
): StreamItem | null => {
    if (item.status === "draft" || !item.youtube_url || !item.title) {
        return null;
    }

    const displayType = toDisplayType(item.type);

    const createdAt =
        item.created_at ||
        item.createdAt ||
        item.updated_at ||
        item.updatedAt ||
        "1970-01-01T00:00:00.000Z";

    return {
        id:
            item._id ||
            item.id ||
            `${item.title}-${index}`,
        title: item.title,
        subtitle:
            item.subtitle ||
            "ScoolFools TV",
        type: displayType,
        youtubeUrl: item.youtube_url,
        thumbnail:
            item.thumbnail_url ||
            getYoutubeThumbnail(
                item.youtube_url,
            ),
        createdAt,
        description:
            item.description || "",
        professorFoolsComment:
            item.professor_fools_comment || "",
        liveStatus:
            item.live_status || "upcoming",
        duration:
            item.duration || undefined,
    };
};

const formatPublishedDate = (
    createdAt: string,
) => {
    const createdDate = new Date(createdAt);
    const now = new Date();

    const differenceMs =
        now.getTime() -
        createdDate.getTime();

    const differenceMinutes =
        Math.floor(
            differenceMs / 60000,
        );

    if (differenceMinutes < 1) {
        return "Just now";
    }

    if (differenceMinutes < 60) {
        return `${differenceMinutes}m ago`;
    }

    const differenceHours =
        Math.floor(
            differenceMinutes / 60,
        );

    if (differenceHours < 24) {
        return `${differenceHours}h ago`;
    }

    const differenceDays =
        Math.floor(
            differenceHours / 24,
        );

    if (differenceDays < 7) {
        return `${differenceDays}d ago`;
    }

    return createdDate.toLocaleDateString();
};

const getThumbnailLabel = (
    item: StreamItem,
) => {
    if (item.type === "Live") {
        if (item.liveStatus === "live") {
            return "LIVE";
        }

        if (item.liveStatus === "ended") {
            return "REPLAY";
        }

        return "UPCOMING";
    }

    return (
        item.duration ||
        formatPublishedDate(item.createdAt)
    );
};

type TVTheme = ReturnType<typeof getTheme>;

function FeedCard({ item, theme, styles, width, active, onActivate, onStop }: {
    item: StreamItem;
    theme: TVTheme;
    styles: ReturnType<typeof createStyles>;
    width: number;
    active: boolean;
    onActivate: (id: string) => void;
    onStop: (id: string) => void;
}) {
    const [descriptionOpen, setDescriptionOpen] = useState(false);
    const [professorOpen, setProfessorOpen] = useState(false);
    const videoId = getYoutubeId(item.youtubeUrl);
    const isPodcast = item.type === "Podcast";
    const isLive = item.type === "Live" && item.liveStatus === "live";
    const badgeColor = isLive ? "#BE123C" : isPodcast ? "#7C3AED" : "#0891B2";
    const height = width * 9 / 16;
    return (
        <View style={styles.card}>
            <View style={[styles.playerWrap, { height }]}>
                {active && videoId ? (
                    <YoutubePlayer
                        height={height}
                        width={width}
                        videoId={videoId}
                        play={true}
                        webViewStyle={styles.youtubeWebView}
                        onChangeState={(state: string) => {
                            if (state === "ended") onStop(item.id);
                        }}
                        initialPlayerParams={{ controls: true, modestbranding: true, rel: false, playsinline: true }}
                    />
                ) : (
                    <TouchableOpacity
                        style={styles.thumbnailTouch}
                        activeOpacity={0.9}
                        accessibilityRole="button"
                        accessibilityLabel={`Play ${item.title}`}
                        disabled={!videoId}
                        onPress={() => onActivate(item.id)}
                    >
                        {!!item.thumbnail && <Image source={{ uri: item.thumbnail }} style={styles.thumbnail} resizeMode="cover" />}
                        <View style={styles.playButton}>
                            <MaterialCommunityIcons name="play" size={35} color="#FFFFFF" />
                        </View>
                        <View style={styles.durationBadge}><Text style={styles.badgeText}>{getThumbnailLabel(item)}</Text></View>
                    </TouchableOpacity>
                )}
                <View pointerEvents="none" style={[styles.typeBadge, { backgroundColor: badgeColor }]} accessibilityLabel={item.type}>
                    <Text style={styles.typeEmoji}>{isPodcast ? "🎙️" : "🎥"}</Text>
                </View>
            </View>
            <View style={styles.info}>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.subtitle}>{item.subtitle} · {formatPublishedDate(item.createdAt)}</Text>
                <TouchableOpacity style={styles.descriptionToggle} activeOpacity={0.8} accessibilityRole="button" accessibilityState={{ expanded: descriptionOpen }} onPress={() => setDescriptionOpen(v => !v)}>
                    <Text style={styles.contextHeading}>Description</Text>
                    <MaterialCommunityIcons name={descriptionOpen ? "chevron-up" : "chevron-down"} size={23} color={theme.cyan} />
                </TouchableOpacity>
                {descriptionOpen && <Text style={styles.descriptionText}>{item.description || "No description has been added for this content yet."}</Text>}
                <View style={styles.contextDivider} />
                <TouchableOpacity style={styles.professorToggle} activeOpacity={0.85} accessibilityRole="button" accessibilityState={{ expanded: professorOpen }} onPress={() => setProfessorOpen(v => !v)}>
                    <View style={styles.professorAvatarWrap}><Image source={professorFoolsAvatar} style={styles.professorAvatar} resizeMode="contain" /></View>
                    <View style={styles.professorIdentity}>
                        <Text style={styles.professorName}>Professor Fools</Text>
                        <Text style={styles.professorLabel}>{professorOpen ? "TAP TO HIDE HIS TAKE" : "TAP TO READ HIS TAKE"}</Text>
                    </View>
                    <MaterialCommunityIcons name={professorOpen ? "chevron-up" : "chevron-down"} size={24} color={theme.cyan} />
                </TouchableOpacity>
                {professorOpen && <View style={styles.professorCommentBox}><Text style={styles.professorComment}>{item.professorFoolsComment || "Professor Fools has not commented on this one yet."}</Text></View>}
            </View>
        </View>
    );
}

export default function TVScreen() {
    const { mode: themeMode } = useTimeTheme();
    const theme = useMemo(() => getTheme(themeMode), [themeMode]);
    const styles = useMemo(() => createStyles(theme), [theme]);
    const { width } = useWindowDimensions();
    const playerWidth = Math.max(1, width - CONTENT_HORIZONTAL_PADDING * 2 - 2);
    const listRef = useRef<FlatList<StreamItem>>(null);
    const [streams, setStreams] = useState<StreamItem[]>([]);
    const [activeId, setActiveId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [showTop, setShowTop] = useState(false);
    const reveal = useRef(new Animated.Value(1)).current;
    const requestId = useRef(0);
    const fetchTVContent = useCallback(async () => {
        const id = ++requestId.current;
        try {
            setError("");
            if (!API_BASE_URL) throw new Error("Missing API base URL for TV content.");
            const response = await fetch(`${API_BASE_URL}/api/tv`);
            if (!response.ok) throw new Error(`TV request failed (${response.status}).`);
            const json: TVApiResponse = await response.json();
            if (!Array.isArray(json) && json.success === false) throw new Error("Could not load TV content.");
            const raw = Array.isArray(json) ? json : Array.isArray(json.data) ? json.data : [];
            const sorted = getNewestByCreatedAt(raw.map(normalizeTVItem).filter((item): item is StreamItem => item !== null));
            if (id !== requestId.current) return;
            setStreams(sorted);
            setActiveId(current => sorted.some(item => item.id === current) ? current : null);
        } catch (err) {
            if (id === requestId.current) setError(err instanceof Error ? err.message : "Could not load TV content.");
        } finally {
            if (id === requestId.current) { setLoading(false); setRefreshing(false); }
        }
    }, []);
    useEffect(() => { void fetchTVContent(); return () => { requestId.current++; }; }, [fetchTVContent]);
    useEffect(() => {
        if (loading) return;
        let cancelled = false;
        AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
            if (cancelled || reduced) return;
            reveal.setValue(0);
            Animated.timing(reveal, { toValue: 1, duration: 320, useNativeDriver: true }).start();
        }).catch(() => { });
        return () => { cancelled = true; reveal.stopAnimation(); };
    }, [loading, reveal]);
    const onRefresh = useCallback(() => { setRefreshing(true); void fetchTVContent(); }, [fetchTVContent]);
    const onStop = useCallback((id: string) => setActiveId(current => current === id ? null : current), []);
    const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: Array<{ item: StreamItem }> }) => {
        setActiveId(current => current && !viewableItems.some(token => token.item.id === current) ? null : current);
    }).current;
    const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 15 }).current;
    if (loading) return <SafeAreaView edges={["left", "right"]} style={styles.safeArea}><View style={styles.loadingContainer}><ActivityIndicator size="small" color={theme.cyan} /></View></SafeAreaView>;
    return (
        <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
            <Animated.View style={{ flex: 1, opacity: reveal, transform: [{ translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
                <FlatList
                    ref={listRef}
                    data={streams}
                    extraData={activeId}
                    keyExtractor={item => item.id}
                    renderItem={({ item }) => <FeedCard item={item} theme={theme} styles={styles} width={playerWidth} active={activeId === item.id} onActivate={setActiveId} onStop={onStop} />}
                    contentContainerStyle={styles.contentContainer}
                    showsVerticalScrollIndicator={false}
                    initialNumToRender={3}
                    windowSize={5}
                    removeClippedSubviews={false}
                    onViewableItemsChanged={onViewableItemsChanged}
                    viewabilityConfig={viewabilityConfig}
                    onScroll={event => setShowTop(event.nativeEvent.contentOffset.y > 450)}
                    scrollEventThrottle={32}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.cyan} colors={[theme.cyan]} progressBackgroundColor={theme.card} />}
                    ListHeaderComponent={error && streams.length > 0 ? <Text style={styles.errorText}>{error}</Text> : null}
                    ListEmptyComponent={<View style={styles.emptyWrap}><Text style={styles.emptyTitle}>{error ? "TV content unavailable" : "No TV content yet"}</Text>{!!error && <><Text style={styles.emptyText}>{error}</Text><TouchableOpacity onPress={onRefresh}><Text style={styles.retry}>Try again</Text></TouchableOpacity></>}</View>}
                />
            </Animated.View>
            {showTop && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Scroll to top" activeOpacity={0.85} style={styles.topButton} onPress={() => listRef.current?.scrollToOffset({ offset: 0, animated: true })}><MaterialCommunityIcons name="arrow-up" color="#FFFFFF" size={25} /></TouchableOpacity>}
        </SafeAreaView>
    );
}

const createStyles = (theme: TVTheme) => StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: theme.safeBg },
    contentContainer: { paddingHorizontal: CONTENT_HORIZONTAL_PADDING, paddingTop: 10, paddingBottom: 125 },
    loadingContainer: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.bg },
    card: { backgroundColor: theme.card, borderRadius: 16, borderWidth: 1, borderColor: theme.border, overflow: "hidden", marginBottom: 20 },
    playerWrap: { width: "100%", backgroundColor: "#000000", overflow: "hidden", position: "relative" },
    youtubeWebView: { backgroundColor: "#000000", margin: 0, padding: 0 },
    thumbnailTouch: { flex: 1, justifyContent: "center", alignItems: "center" },
    thumbnail: { ...StyleSheet.absoluteFillObject, width: "100%", height: "100%" },
    playButton: { width: 58, height: 58, borderRadius: 29, backgroundColor: "rgba(0,0,0,0.72)", alignItems: "center", justifyContent: "center" },
    typeBadge: { position: "absolute", top: 9, right: 9, width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    typeEmoji: { fontSize: 19 },
    durationBadge: { position: "absolute", right: 8, bottom: 8, backgroundColor: "rgba(0,0,0,0.82)", borderRadius: 5, paddingHorizontal: 7, paddingVertical: 3 },
    badgeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "800" },
    info: { paddingHorizontal: 13, paddingTop: 11, paddingBottom: 12 },
    title: { color: theme.text, fontSize: 22, lineHeight: 25, fontFamily: "Rajdhani_700Bold" },
    subtitle: { color: theme.muted, fontSize: 11.5, marginTop: 4, marginBottom: 10 },
    descriptionToggle: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 36 },
    contextHeading: { color: theme.text, fontSize: 16, fontFamily: "Rajdhani_700Bold" },
    descriptionText: { color: theme.subtext, fontSize: 12, lineHeight: 18, paddingVertical: 6 },
    contextDivider: { height: StyleSheet.hairlineWidth, backgroundColor: theme.border, marginVertical: 8 },
    professorToggle: { flexDirection: "row", alignItems: "center" },
    professorAvatarWrap: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", overflow: "hidden", backgroundColor: theme.cyanSoft, borderWidth: 1, borderColor: theme.cyan, marginRight: 9 },
    professorAvatar: { width: 37, height: 37 },
    professorIdentity: { flex: 1 },
    professorName: { color: theme.text, fontSize: 16, lineHeight: 19, fontFamily: "Rajdhani_700Bold" },
    professorLabel: { color: theme.cyan, fontSize: 9.5, lineHeight: 13, fontFamily: "Rajdhani_700Bold", letterSpacing: 0.6 },
    professorCommentBox: { backgroundColor: theme.cyanSoft, borderLeftWidth: 3, borderLeftColor: theme.cyan, borderRadius: 10, padding: 10, marginTop: 10 },
    professorComment: { color: theme.text, fontSize: 12, lineHeight: 18 },
    topButton: { position: "absolute", right: 19, bottom: 92, width: 46, height: 46, borderRadius: 23, backgroundColor: "#0891B2", alignItems: "center", justifyContent: "center", elevation: 6, shadowColor: "#000000", shadowOpacity: 0.22, shadowRadius: 5, shadowOffset: { width: 0, height: 3 } },
    emptyWrap: { alignItems: "center", justifyContent: "center", paddingTop: 90, paddingHorizontal: 26 },
    emptyTitle: { color: theme.text, fontSize: 22, fontFamily: "Rajdhani_700Bold", marginBottom: 8 },
    emptyText: { color: theme.muted, textAlign: "center", fontSize: 13 },
    errorText: { color: theme.red, marginBottom: 10, fontSize: 12 },
    retry: { color: theme.cyan, fontSize: 15, fontWeight: "700", padding: 14 },
});
