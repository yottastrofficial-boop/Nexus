const PROFILE_CHOICES = Object.freeze({
  plasma: "KDE Plasma — configurável",
  gnome: "GNOME — foco e simplicidade",
  cinnamon: "Cinnamon — desktop clássico",
  xfce: "XFCE — leve e modular",
  tiling: "Tiling — janelas organizadas em zonas"
});

const PREFERENCE_CHOICES = Object.freeze({
  desktopDensity: Object.freeze({
    compact: "Compacta",
    balanced: "Equilibrada",
    spacious: "Espaçosa"
  }),
  desktopTitleAlignment: Object.freeze({
    start: "À esquerda",
    center: "Centralizado"
  }),
  desktopControlsSide: Object.freeze({
    right: "À direita",
    left: "À esquerda"
  }),
  desktopCorners: Object.freeze({
    sharp: "Retos",
    subtle: "Discretos",
    rounded: "Arredondados"
  }),
  desktopShadow: Object.freeze({
    none: "Sem sombra",
    soft: "Suave",
    strong: "Marcada"
  }),
  desktopAccent: Object.freeze({
    profile: "Cor do perfil",
    blue: "Azul",
    violet: "Violeta",
    green: "Verde",
    amber: "Âmbar"
  })
});

const SETTING_DEFAULTS = Object.freeze({
  desktopEnvironment: "plasma",
  desktopDensity: "balanced",
  desktopTitleAlignment: "start",
  desktopControlsSide: "right",
  desktopCorners: "subtle",
  desktopShadow: "soft",
  desktopAccent: "profile"
});

const SETTING_LABELS = Object.freeze({
  desktopEnvironment: ["Ambiente do Editor", "Escolha a linguagem visual das janelas e ferramentas do Editor NEXUS."],
  desktopDensity: ["Densidade das janelas", "Controla a altura dos cabeçalhos e o espaçamento geral das janelas."],
  desktopTitleAlignment: ["Alinhamento dos títulos", "Define o alinhamento dos títulos nas barras das janelas."],
  desktopControlsSide: ["Posição dos controles", "Escolha em qual lado os controles da janela devem ficar."],
  desktopCorners: ["Formato das janelas", "Personaliza o raio dos cantos das janelas."],
  desktopShadow: ["Sombras das janelas", "Controla a intensidade das sombras das janelas."],
  desktopAccent: ["Cor de destaque", "Escolha a cor de destaque do ambiente ou acompanhe o perfil selecionado."]
});

const normalizeChoice = (key, value) => {
  const choices = key === "desktopEnvironment" ? PROFILE_CHOICES : PREFERENCE_CHOICES[key];
  const candidate = String(value ?? "").trim().toLowerCase();
  return choices && Object.hasOwn(choices, candidate) ? candidate : SETTING_DEFAULTS[key];
};

function applyPreferences(documentRef, preferences) {
  const root = documentRef?.documentElement;
  if (!root) return false;
  root.dataset.nexusDesktopProfile = normalizeChoice("desktopEnvironment", preferences.desktopEnvironment);
  for (const key of Object.keys(PREFERENCE_CHOICES)) {
    const dataKey = key.replace(/^desktop/, "nexusDesktop");
    root.dataset[dataKey] = normalizeChoice(key, preferences[key]);
  }
  return true;
}

export function installNexusDesktopEnvironment({
  gameRef = globalThis.game,
  documentRef = globalThis.document
} = {}) {
  if (!gameRef?.settings?.register || !gameRef?.settings?.get || !gameRef?.settings?.set) {
    throw new TypeError("O ambiente desktop exige o serviço de configurações do Foundry.");
  }

  let api = null;
  const settings = ["desktopEnvironment", ...Object.keys(PREFERENCE_CHOICES)];
  for (const key of settings) {
    const registered = gameRef.settings.settings?.get?.(`nexus.${key}`);
    if (registered) continue;
    const [name, hint] = SETTING_LABELS[key];
    const choices = key === "desktopEnvironment" ? PROFILE_CHOICES : PREFERENCE_CHOICES[key];
    gameRef.settings.register("nexus", key, {
      name,
      hint,
      scope: "client",
      config: true,
      type: String,
      choices: { ...choices },
      default: SETTING_DEFAULTS[key],
      onChange: () => api?.apply()
    });
  }

  api = {
    profiles: { ...PROFILE_CHOICES },
    choices: Object.fromEntries(Object.entries(PREFERENCE_CHOICES).map(([key, values]) => [key, { ...values }])),
    getPreferences() {
      return Object.fromEntries(settings.map(key => [
        key,
        normalizeChoice(key, gameRef.settings.get("nexus", key))
      ]));
    },
    getProfile() {
      return this.getPreferences().desktopEnvironment;
    },
    async setProfile(value) {
      await gameRef.settings.set("nexus", "desktopEnvironment", normalizeChoice("desktopEnvironment", value));
      this.apply();
      return this.getProfile();
    },
    async setPreferences(patch = {}) {
      if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
        throw new TypeError("As preferências do ambiente devem ser informadas em um objeto.");
      }
      const allowed = new Set(settings);
      for (const key of Object.keys(patch)) {
        if (!allowed.has(key)) throw new TypeError(`Preferência de ambiente desconhecida: ${key}`);
      }
      for (const [key, value] of Object.entries(patch)) {
        await gameRef.settings.set("nexus", key, normalizeChoice(key, value));
      }
      this.apply();
      return this.getPreferences();
    },
    apply() {
      return applyPreferences(documentRef, this.getPreferences());
    }
  };

  gameRef.nexus ??= {};
  gameRef.nexus.desktopEnvironment = api;
  api.apply();
  return api;
}
