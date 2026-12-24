const PROFILE_CHOICES = Object.freeze({
  plasma: "KDE Plasma — configurável",
  gnome: "GNOME — foco e simplicidade",
  cinnamon: "Cinnamon — desktop clássico",
  xfce: "XFCE — leve e modular",
  tiling: "Tiling — janelas organizadas em zonas"
});
const SETTING_KEY = "desktopEnvironment";

function normalizeProfile(value) {
  const profile = String(value ?? "").trim().toLowerCase();
  return Object.hasOwn(PROFILE_CHOICES, profile) ? profile : "plasma";
}

function applyProfile(documentRef, value) {
  const root = documentRef?.documentElement;
  if (!root) return false;
  root.dataset.nexusDesktopProfile = normalizeProfile(value);
  return true;
}

export function installNexusDesktopEnvironment({
  gameRef = globalThis.game,
  documentRef = globalThis.document
} = {}) {
  if (!gameRef?.settings?.register || !gameRef?.settings?.get) {
    throw new TypeError("O ambiente desktop exige o serviço de configurações do Foundry.");
  }

  const current = gameRef.settings.settings?.get?.(`nexus.${SETTING_KEY}`);
  if (!current) {
    gameRef.settings.register("nexus", SETTING_KEY, {
      name: "Ambiente do Editor",
      hint: "Escolha a linguagem visual das janelas e ferramentas do Editor NEXUS.",
      scope: "client",
      config: true,
      type: String,
      choices: { ...PROFILE_CHOICES },
      default: "plasma",
      onChange: value => applyProfile(documentRef, value)
    });
  }

  const api = {
    profiles: { ...PROFILE_CHOICES },
    getProfile() {
      return normalizeProfile(gameRef.settings.get("nexus", SETTING_KEY));
    },
    async setProfile(value) {
      const profile = normalizeProfile(value);
      await gameRef.settings.set("nexus", SETTING_KEY, profile);
      applyProfile(documentRef, profile);
      return profile;
    },
    apply() {
      return applyProfile(documentRef, this.getProfile());
    }
  };

  gameRef.nexus ??= {};
  gameRef.nexus.desktopEnvironment = api;
  applyProfile(documentRef, api.getProfile());
  return api;
}
