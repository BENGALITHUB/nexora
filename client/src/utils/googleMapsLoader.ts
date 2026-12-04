export function getGoogleMaps(): any {
    if (typeof window === "undefined") return undefined;
    return (window as unknown as { google?: { maps?: any } }).google?.maps;
}

let googleMapsLoaderPromise: Promise<void> | null = null;

export function loadGoogleMapsApi(apiKey: string): Promise<void> {
    if (typeof window === "undefined") {
        return Promise.reject(new Error("Google Maps can only load in a browser."));
    }
    const existing = getGoogleMaps();
    if (existing?.importLibrary || existing?.Map) {
        return Promise.resolve();
    }
    if (googleMapsLoaderPromise) {
        return googleMapsLoaderPromise;
    }

    googleMapsLoaderPromise = new Promise<void>((resolve, reject) => {
        const win = window as unknown as {
            gm_authFailure?: () => void;
            __nexoraGmapsReady?: () => void;
        };

        win.gm_authFailure = () => {
            googleMapsLoaderPromise = null;
            reject(
                new Error(
                    "Google Maps authentication failed. Verify your API key restrictions and billing."
                )
            );
        };

        const existingScript = document.querySelector<HTMLScriptElement>(
            'script[src*="maps.googleapis.com/maps/api/js"]'
        );
        if (existingScript) {
            const startedAt = Date.now();
            const checkReady = () => {
                const gm = getGoogleMaps();
                if (gm?.importLibrary || gm?.Map) {
                    resolve();
                } else if (Date.now() - startedAt > 8000) {
                    googleMapsLoaderPromise = null;
                    reject(new Error("Timed out waiting for Google Maps to initialize."));
                } else {
                    window.setTimeout(checkReady, 100);
                }
            };
            checkReady();
            return;
        }

        win.__nexoraGmapsReady = () => {
            if (getGoogleMaps()?.importLibrary || getGoogleMaps()?.Map) {
                resolve();
            } else {
                googleMapsLoaderPromise = null;
                reject(new Error("Google Maps loaded without the maps namespace."));
            }
        };

        const script = document.createElement("script");
        script.dataset.nexoraGmaps = "true";
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
            apiKey
        )}&libraries=places,geocoding&v=weekly&callback=__nexoraGmapsReady`;
        script.async = true;
        script.defer = true;
        script.onerror = () => {
            googleMapsLoaderPromise = null;
            reject(
                new Error(
                    "Unable to reach Google Maps. Check your network connection or enter your address manually."
                )
            );
        };
        document.head.appendChild(script);
    });

    return googleMapsLoaderPromise;
}
