import React, { useMemo, useState } from "react";
import {
    Alert,
    Linking,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
    CommonActions,
    useNavigation,
} from "@react-navigation/native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
    useTimeTheme,
    type TimeTheme,
} from "../context/TimeThemeContext";

import { shutdownIAP } from "../../src/services/iap";

const PRIVACY_POLICY_URL =
    "https://docs.google.com/document/d/1x89dsZKNnP55mcu75N2DvPvFwjq0fDyH0bNQo-7cJYs/edit?usp=sharing";

const TERMS_URL =
    "https://docs.google.com/document/d/1LLgL85tlzF8FWpL_cag6nZJMMIB8dhLWaC0nKtncXAI/edit?usp=sharing";

/*
|--------------------------------------------------------------------------
| Login-scoped storage
|--------------------------------------------------------------------------
|
| Do not store App Store or Google Play ownership as trusted local state.
| The backend user record remains the source of truth.
|
| Add any other account-specific cached keys your app currently uses.
|
*/

const LOGIN_SCOPED_STORAGE_KEYS = [
    "token",
    "user",
];

const getMenuTheme = (mode: TimeTheme) => {
    const isDay = mode === "day";

    return {
        bg: isDay ? "#FFFFFF" : "#000000",
        card: isDay ? "#F8FAFC" : "#050816",
        hero: isDay ? "#FFFFFF" : "#070A10",
        bubble: isDay ? "#EAFBFF" : "#0B1220",
        text: isDay ? "#07111F" : "#FFFFFF",
        subtext: isDay ? "#475569" : "#D7DBE3",
        muted: isDay ? "#64748B" : "#8A8F98",
        border: isDay
            ? "rgba(7,17,31,0.10)"
            : "#12203A",
        divider: isDay
            ? "rgba(7,17,31,0.08)"
            : "#101A2E",
        cyan: "#06B6D4",
        yellow: "#FACC15",
        danger: "#FF6B6B",
        homeBg: isDay ? "#06B6D4" : "#0B1A4A",
    };
};

export default function MenuScreen() {
    const navigation = useNavigation<any>();
    const { mode: themeMode } = useTimeTheme();

    const [aboutVisible, setAboutVisible] =
        useState(false);

    const theme = useMemo(
        () => getMenuTheme(themeMode),
        [themeMode]
    );

    const styles = useMemo(
        () => createStyles(theme),
        [theme]
    );

    const handleOpenLink = async (
        url: string,
        label: string
    ) => {
        try {
            const supported =
                await Linking.canOpenURL(url);

            if (!supported) {
                Alert.alert(
                    "Link unavailable",
                    `Unable to open ${label} right now.`
                );
                return;
            }

            await Linking.openURL(url);
        } catch (error) {
            console.log(
                `Open ${label} error:`,
                error
            );

            Alert.alert(
                "Error",
                `Failed to open ${label}.`
            );
        }
    };

    const completeLogout = async () => {
        /*
         * Stop all purchase listeners and clear pending callbacks before
         * removing the authenticated user.
         *
         * This prevents a purchase initiated by Account A from completing
         * through a callback after Account B signs in.
         */
        await shutdownIAP();

        try {
            await GoogleSignin.signOut();
        } catch (error) {
            console.log(
                "Google sign out warning:",
                error
            );
        }

        await AsyncStorage.multiRemove(
            LOGIN_SCOPED_STORAGE_KEYS
        );

        /*
         * Reset the full navigation state instead of replacing only the
         * current screen. This removes authenticated screens from history.
         */
        navigation.dispatch(
            CommonActions.reset({
                index: 0,
                routes: [
                    {
                        name: "GoogleSignIn",
                    },
                ],
            })
        );
    };

    const handleLogout = () => {
        Alert.alert(
            "Logout",
            "Are you sure you want to log out?",
            [
                {
                    text: "Cancel",
                    style: "cancel",
                },
                {
                    text: "Logout",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await completeLogout();
                        } catch (error) {
                            console.log(
                                "Logout error:",
                                error
                            );

                            Alert.alert(
                                "Error",
                                "Failed to log out."
                            );
                        }
                    },
                },
            ]
        );
    };

    const handleDeleteAccount = () => {
        navigation.navigate("DeleteAccount");
    };

    return (
        <SafeAreaView
            style={styles.container}
            edges={[
                "left",
                "right",
                "bottom",
            ]}
        >
            <View style={styles.content}>
                <View style={styles.hero}>
                    <TouchableOpacity
                        onPress={() =>
                            navigation.goBack()
                        }
                        style={styles.backButton}
                        activeOpacity={0.8}
                    >
                        <Ionicons
                            name="arrow-back"
                            size={22}
                            color={theme.text}
                        />
                    </TouchableOpacity>

                    <View
                        style={
                            styles.heroTextWrap
                        }
                    >


                        <Text
                            style={
                                styles.screenTitle
                            }
                        >
                            Menu
                        </Text>
                    </View>
                </View>

                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={
                        styles.scrollContent
                    }
                    showsVerticalScrollIndicator={
                        false
                    }
                >
                    <View style={styles.card}>
                        <MenuItem
                            icon="person-circle-outline"
                            color={theme.cyan}
                            title="Profile Settings"
                            onPress={() =>
                                navigation.navigate(
                                    "AccountSettings"
                                )
                            }
                            styles={styles}
                            theme={theme}
                        />
                        <MenuItem
                            icon="trash-outline"
                            color="#FF7900"
                            title="My Dumps"
                            onPress={() => navigation.navigate("MyDumps")}
                            styles={styles}
                            theme={theme}
                        />

                        <MenuItem
                            icon="information-circle-outline"
                            color={theme.cyan}
                            title="About ScoolFools"
                            onPress={() =>
                                setAboutVisible(
                                    true
                                )
                            }
                            styles={styles}
                            theme={theme}
                        />

                        <MenuItem
                            icon="mail-outline"
                            color={theme.cyan}
                            title="Contact Us"
                            onPress={() =>
                                navigation.navigate(
                                    "ContactUs"
                                )
                            }
                            styles={styles}
                            theme={theme}
                        />

                        <MenuItem
                            icon="notifications-outline"
                            color={theme.cyan}
                            title="Notifications"
                            onPress={() =>
                                navigation.navigate(
                                    "Notifications"
                                )
                            }
                            styles={styles}
                            theme={theme}
                        />

                        <MenuItem
                            icon="calendar-outline"
                            color={theme.cyan}
                            title="Events"
                            onPress={() =>
                                navigation.navigate(
                                    "EventsScreen"
                                )
                            }
                            styles={styles}
                            theme={theme}
                        />

                        <MenuItem
                            icon="game-controller-outline"
                            color={theme.yellow}
                            title="Study Break Party Games 🎉"
                            onPress={() =>
                                navigation.navigate(
                                    "GameHome"
                                )
                            }
                            styles={styles}
                            theme={theme}
                            last
                        />
                    </View>

                    <View
                        style={styles.sectionGap}
                    />

                    <View style={styles.card}>
                        <MenuItem
                            icon="document-text-outline"
                            color={theme.cyan}
                            title="Privacy Policy"
                            onPress={() =>
                                handleOpenLink(
                                    PRIVACY_POLICY_URL,
                                    "Privacy Policy"
                                )
                            }
                            styles={styles}
                            theme={theme}
                        />

                        <MenuItem
                            icon="shield-checkmark-outline"
                            color={theme.cyan}
                            title="Terms & Conditions"
                            onPress={() =>
                                handleOpenLink(
                                    TERMS_URL,
                                    "Terms & Conditions"
                                )
                            }
                            styles={styles}
                            theme={theme}
                            last
                        />
                    </View>

                    <View
                        style={styles.sectionGap}
                    />

                    <View style={styles.card}>
                        <MenuItem
                            icon="log-out-outline"
                            color={theme.yellow}
                            title="Logout"
                            onPress={handleLogout}
                            styles={styles}
                            theme={theme}
                        />

                        <MenuItem
                            icon="trash-outline"
                            color={theme.danger}
                            title="Delete Account"
                            danger
                            last
                            onPress={
                                handleDeleteAccount
                            }
                            styles={styles}
                            theme={theme}
                        />
                    </View>

                    <View
                        style={styles.bottomSpacer}
                    />
                </ScrollView>
            </View>

            <Modal
                visible={aboutVisible}
                transparent
                animationType="fade"
                onRequestClose={() =>
                    setAboutVisible(false)
                }
            >
                <View
                    style={styles.modalOverlay}
                >
                    <View
                        style={styles.modalCard}
                    >
                        <View
                            style={
                                styles.modalHeader
                            }
                        >
                            <Text
                                style={
                                    styles.modalTitle
                                }
                            >
                                About ScoolFools
                            </Text>

                            <Pressable
                                onPress={() =>
                                    setAboutVisible(
                                        false
                                    )
                                }
                                style={
                                    styles.closeButton
                                }
                            >
                                <Ionicons
                                    name="close"
                                    size={22}
                                    color={
                                        theme.text
                                    }
                                />
                            </Pressable>
                        </View>

                        <ScrollView
                            showsVerticalScrollIndicator={
                                false
                            }
                            contentContainerStyle={
                                styles.modalScrollContent
                            }
                        >
                            <Text
                                style={
                                    styles.modalBody
                                }
                            >
                                ScoolFools is a student community app built for campus news, sports, rankings, TV content, and student culture.
                            </Text>

                            <Text
                                style={
                                    styles.modalBody
                                }
                            >
                                The goal is to make school life feel more connected, more fun, and easier to follow.
                            </Text>
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

function MenuItem({
    icon,
    color,
    title,
    onPress,
    danger = false,
    last = false,
    styles,
    theme,
}: {
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    title: string;
    onPress: () => void;
    danger?: boolean;
    last?: boolean;
    styles: ReturnType<
        typeof createStyles
    >;
    theme: ReturnType<
        typeof getMenuTheme
    >;
}) {
    return (
        <TouchableOpacity
            style={[
                styles.menuItem,
                last &&
                styles.lastMenuItem,
            ]}
            activeOpacity={0.85}
            onPress={onPress}
        >
            <View style={styles.menuLeft}>
                <View
                    style={styles.iconBubble}
                >
                    <Ionicons
                        name={icon}
                        size={21}
                        color={color}
                    />
                </View>

                <Text
                    style={[
                        styles.menuText,
                        danger &&
                        styles.deleteText,
                    ]}
                >
                    {title}
                </Text>
            </View>

            <Ionicons
                name="chevron-forward"
                size={20}
                color={theme.muted}
            />
        </TouchableOpacity>
    );
}

const createStyles = (
    theme: ReturnType<
        typeof getMenuTheme
    >
) =>
    StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: theme.bg,
        },

        content: {
            flex: 1,
            paddingHorizontal: 20,
            paddingTop: 8,
        },

        hero: {
            minHeight: 68,
            flexDirection: "row",
            alignItems: "center",
            marginBottom: 10,
        },

        backButton: {
            width: 36,
            height: 36,
            alignItems: "center",
            justifyContent: "center",
            marginRight: 10,
        },

        heroTextWrap: {
            flex: 1,
        },

        heroEyebrow: {
            color: theme.cyan,
            fontSize: 13,
            fontFamily:
                "Rajdhani_700Bold",
            letterSpacing: 1.8,
        },

        screenTitle: {
            color: theme.text,
            fontSize: 32,
            fontFamily:
                "Rajdhani_700Bold",
            letterSpacing: 0.6,
            marginTop: -2,
        },

        scrollView: {
            flex: 1,
        },

        scrollContent: {
            paddingBottom:
                Platform.OS === "android"
                    ? 210
                    : 150,
        },

        card: {
            backgroundColor: "transparent",
        },

        sectionGap: {
            height: 18,
        },

        menuItem: {
            minHeight: 58,
            paddingHorizontal: 2,
            flexDirection: "row",
            alignItems: "center",
            justifyContent:
                "space-between",
            borderBottomWidth: 1,
            borderBottomColor:
                theme.divider,
        },

        lastMenuItem: {
            borderBottomWidth: 0,
        },

        menuLeft: {
            flexDirection: "row",
            alignItems: "center",
            flex: 1,
            paddingRight: 12,
        },

        iconBubble: {
            width: 32,
            height: 36,
            alignItems: "center",
            justifyContent: "center",
        },

        menuText: {
            color: theme.text,
            fontSize: 18,
            fontFamily:
                "Rajdhani_700Bold",
            letterSpacing: 0.35,
            marginLeft: 10,
        },

        deleteText: {
            color: theme.danger,
        },

        bottomSpacer: {
            height: 30,
        },

        modalOverlay: {
            flex: 1,
            backgroundColor:
                "rgba(0,0,0,0.72)",
            justifyContent: "center",
            paddingHorizontal: 20,
        },

        modalCard: {
            backgroundColor: theme.card,
            borderRadius: 24,
            borderWidth: 1,
            borderColor: theme.cyan,
            maxHeight: "70%",
            overflow: "hidden",
        },

        modalHeader: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent:
                "space-between",
            paddingHorizontal: 18,
            paddingVertical: 16,
            borderBottomWidth: 1,
            borderBottomColor:
                theme.divider,
        },

        modalTitle: {
            color: theme.text,
            fontSize: 24,
            fontFamily:
                "Rajdhani_700Bold",
            letterSpacing: 0.4,
            flex: 1,
            paddingRight: 12,
        },

        closeButton: {
            width: 34,
            height: 34,
            borderRadius: 17,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor:
                theme.bubble,
        },

        modalScrollContent: {
            paddingHorizontal: 18,
            paddingVertical: 18,
        },

        modalBody: {
            color: theme.subtext,
            fontSize: 15,
            lineHeight: 24,
            marginBottom: 16,
        },
    });