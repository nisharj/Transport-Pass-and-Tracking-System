export const isDemoMode = process.env.EXPO_PUBLIC_DEMO_MODE !== 'false';

export const featureAvailability = {
  languages: {
    en: true,
    ta: true,
    hi: false,
    te: false,
  },
  authentication: {
    phone: true,
    guest: true,
    google: false,
    facebook: false,
  },
  payments: {
    demoWallet: isDemoMode,
    unverifiedUpi: process.env.EXPO_PUBLIC_ENABLE_UNVERIFIED_UPI === 'true',
  },
} as const;

export const upcomingFeatureCopy = {
  hindi: {
    title: 'Next stop: Hindi!',
    message: "We're working on bringing Loop to Hindi-speaking passengers. Until then, continue your journey in English or Tamil.",
    icon: 'globe',
  },
  telugu: {
    title: 'Next stop: Telugu!',
    message: "We're getting Loop ready for Telugu-speaking passengers. Until then, enjoy your journey in English or Tamil.",
    icon: 'globe',
  },
  google: {
    title: 'Next stop: Google Sign-in!',
    message: "We're preparing a smoother way to sign in. Until then, hop on board using your phone number or continue as a guest.",
    icon: 'user',
  },
  facebook: {
    title: 'Next stop: Facebook Sign-in!',
    message: 'Another way to start your journey is on the way. For now, continue with your phone number or explore Loop as a guest.',
    icon: 'users',
  },
  upi: {
    title: 'UPI checkout disabled in demo',
    message: 'Unverified external UPI app redirects are disabled during development to prevent unconfirmed tickets. Please use the Demo Loop Wallet for testing.',
    icon: 'shield',
  },
} as const;
