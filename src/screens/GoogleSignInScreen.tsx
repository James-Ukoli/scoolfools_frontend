import React, { useState } from "react";
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Image,
    ImageBackground,
    Alert,
    ActivityIndicator,
    Platform,
    Linking,
    StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as AppleAuthentication from "expo-apple-authentication";

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

const PRIVACY_POLICY_URL =
    "https://docs.google.com/document/d/1x89dsZKNnP55mcu75N2DvPvFwjq0fDyH0bNQo-7cJYs/edit?usp=sharing";

const TERMS_URL =
    "https://docs.google.com/document/d/1LLgL85tlzF8FWpL_cag6nZJMMIB8dhLWaC0nKtncXAI/edit?usp=sharing";

const getOnboardingRoute = (
    onboardingStage?: "profile" | "introVideo" | "complete"
) => {
    switch (onboardingStage) {
        case "introVideo":
            return "IntroVideo";

        case "complete":
            return "MainTabs";

        case "profile":
        default:
            return "SetupProfile";
    }
};

export default function GoogleSignInScreen({ navigation }: any) {
    const [loadingProvider, setLoadingProvider] = useState<
        "google" | "apple" | null
    >(null);

    const openLink = async (url: string) => {
        try {
            const supported = await Linking.canOpenURL(url);

            if (supported) {
                await Linking.openURL(url);
            } else {
                Alert.alert("Error", "Cannot open this link.");
            }
        } catch {
            Alert.alert(
                "Error",
                "Something went wrong while opening the link."
            );
        }
    };

    const handleReviewerLogin = () => {
        navigation.navigate("ReviewerLogin");
    };

    const handleGoogleSignIn = async () => {
        try {
            setLoadingProvider("google");

            await GoogleSignin.hasPlayServices();

            const response: any = await GoogleSignin.signIn();

            const googleUser =
                response?.data?.user ||
                response?.user ||
                response;

            if (!googleUser?.email || !googleUser?.id) {
                throw new Error("Missing Google user data");
            }

            const payload = {
                email: googleUser.email,
                username:
                    googleUser.name ||
                    googleUser.email.split("@")[0],
                googleId: googleUser.id,
                avatar: googleUser.photo || "",
            };

            const res = await fetch(
                `${API_BASE_URL}/api/auth/google`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(payload),
                }
            );

            const data = await res.json();

            if (!res.ok || !data?.token) {
                throw new Error(
                    data?.message ||
                    "Backend Google authentication failed"
                );
            }

            await AsyncStorage.setItem("token", data.token);
            await AsyncStorage.setItem(
                "user",
                JSON.stringify(data.user)
            );

            const nextRoute = getOnboardingRoute(
                data.user?.onboardingStage
            );

            navigation.reset({
                index: 0,
                routes: [{ name: nextRoute }],
            });
        } catch (error: any) {
            Alert.alert(
                "Google Sign In Failed",
                error?.message || "Something went wrong."
            );
        } finally {
            setLoadingProvider(null);
        }
    };

    const handleAppleSignIn = async () => {
        try {
            setLoadingProvider("apple");

            const credential =
                await AppleAuthentication.signInAsync({
                    requestedScopes: [
                        AppleAuthentication
                            .AppleAuthenticationScope.FULL_NAME,
                        AppleAuthentication
                            .AppleAuthenticationScope.EMAIL,
                    ],
                });

            if (!credential?.user || !credential?.identityToken) {
                throw new Error("Missing Apple credentials");
            }

            const payload = {
                appleId: credential.user,
                identityToken: credential.identityToken,
                email: credential.email || null,
                username:
                    [
                        credential.fullName?.givenName,
                        credential.fullName?.familyName,
                    ]
                        .filter(Boolean)
                        .join(" ")
                        .trim() || null,
                avatar: "",
            };

            const res = await fetch(
                `${API_BASE_URL}/api/auth/apple`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(payload),
                }
            );

            const data = await res.json();

            if (!res.ok || !data?.token) {
                throw new Error(
                    data?.message ||
                    "Backend Apple authentication failed"
                );
            }

            await AsyncStorage.setItem("token", data.token);
            await AsyncStorage.setItem(
                "user",
                JSON.stringify(data.user)
            );

            const nextRoute = getOnboardingRoute(
                data.user?.onboardingStage
            );

            navigation.reset({
                index: 0,
                routes: [{ name: nextRoute }],
            });
        } catch (error: any) {
            if (error?.code === "ERR_REQUEST_CANCELED") {
                return;
            }

            Alert.alert(
                "Apple Sign In Failed",
                error?.message || "Something went wrong."
            );
        } finally {
            setLoadingProvider(null);
        }
    };

    return (
        <ImageBackground
            source={require("../../assets/images/spashscreen3.png")}
            style={styles.background}
            resizeMode="cover"
        >
            <StatusBar barStyle="dark-content" />
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.container}>
                    <View style={styles.spacer} />

                    <View style={styles.bottomSection}>
                        {Platform.OS === "ios" && (
                            <View style={styles.appleButtonWrapper}>
                                <AppleAuthentication.AppleAuthenticationButton
                                    buttonType={
                                        AppleAuthentication
                                            .AppleAuthenticationButtonType
                                            .SIGN_IN
                                    }
                                    buttonStyle={
                                        AppleAuthentication
                                            .AppleAuthenticationButtonStyle
                                            .BLACK
                                    }
                                    cornerRadius={16}
                                    style={styles.appleButton}
                                    onPress={handleAppleSignIn}
                                />
                            </View>
                        )}

                        {Platform.OS === "android" && (
                            <TouchableOpacity
                                style={styles.reviewerLoginButton}
                                onPress={handleReviewerLogin}
                                disabled={loadingProvider !== null}
                                activeOpacity={0.75}
                            >
                                <Text style={styles.reviewerLoginText}>
                                    Already have an account?{" "}
                                    <Text style={styles.reviewerLoginLink}>
                                        Login
                                    </Text>
                                </Text>
                            </TouchableOpacity>
                        )}

                        <TouchableOpacity
                            style={styles.googleButton}
                            onPress={handleGoogleSignIn}
                            disabled={loadingProvider !== null}
                            activeOpacity={0.85}
                        >
                            {loadingProvider === "google" ? (
                                <ActivityIndicator color="#000000" />
                            ) : (
                                <>
                                    <Image
                                        source={require("../../assets/images/googlelogo.png")}
                                        style={styles.googleIcon}
                                        resizeMode="contain"
                                    />

                                    <Text style={styles.googleButtonText}>
                                        Sign in with Google
                                    </Text>
                                </>
                            )}
                        </TouchableOpacity>

                        <Text style={styles.legalText}>
                            By continuing, you agree to our{" "}
                            <Text
                                style={styles.linkText}
                                onPress={() => openLink(TERMS_URL)}
                            >
                                Terms
                            </Text>{" "}
                            and{" "}
                            <Text
                                style={styles.linkText}
                                onPress={() =>
                                    openLink(PRIVACY_POLICY_URL)
                                }
                            >
                                Privacy Policy
                            </Text>
                            .
                        </Text>
                    </View>
                </View>
            </SafeAreaView>
        </ImageBackground>
    );
}

const styles = StyleSheet.create({
    background: {
        flex: 1,
        width: "100%",
        height: "100%",
        backgroundColor: "#06D7DE",
    },

    safeArea: {
        flex: 1,
    },

    container: {
        flex: 1,
        justifyContent: "space-between",
        paddingHorizontal: 24,
    },

    spacer: {
        flex: 1,
    },

    bottomSection: {
        paddingBottom: 5,
    },

    appleButton: {
        width: "100%",
        height: 56,
    },

    appleButtonWrapper: {
        borderRadius: 16,

        shadowColor: "#FFFFFF",
        shadowOffset: {
            width: 0,
            height: 0,
        },
        shadowOpacity: 0.65,
        shadowRadius: 12,
        elevation: 8,

        marginBottom: 12,
    },

    reviewerLoginButton: {
        alignSelf: "center",
        paddingVertical: 8,
        paddingHorizontal: 12,
        marginBottom: 8,
    },

    reviewerLoginText: {
        color: "#07111F",
        fontSize: 14,
        fontWeight: "600",
        textAlign: "center",
        textShadowColor: "rgba(255, 255, 255, 0.9)",
        textShadowOffset: {
            width: 0,
            height: 1,
        },
        textShadowRadius: 3,
    },

    reviewerLoginLink: {
        fontWeight: "900",
        textDecorationLine: "underline",
    },

    googleButton: {
        width: "100%",
        height: 56,
        borderRadius: 28,
        backgroundColor: "rgba(6, 182, 212, 0.78)",
        borderWidth: 1.5,
        borderColor: "rgba(255, 255, 255, 0.65)",
        justifyContent: "center",
        alignItems: "center",
        flexDirection: "row",

        shadowColor: "#06B6D4",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
        elevation: 5,
    },

    googleIcon: {
        width: 20,
        height: 20,
        marginRight: 10,
    },

    googleButtonText: {
        color: "#000000",
        fontSize: 16,
        fontWeight: "700",
    },

    legalText: {
        color: "#07111F",
        fontSize: 11,
        lineHeight: 16,
        fontWeight: "600",
        textAlign: "center",
        alignSelf: "center",
        marginTop: 16,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 12,
        overflow: "hidden",
        backgroundColor: "rgba(255,255,255,0.88)",
    },

    linkText: {
        color: "#075E78",
        fontWeight: "800",
        textDecorationLine: "underline",
    },
});