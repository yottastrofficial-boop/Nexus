/**
 * Renders the contextual Inspector for the NEXUS actor sheet.
 * Selection state and Canvas highlighting remain owned by NexusActorSheet;
 * this module owns only the DOM projection of the current inspector context.
 */
export function renderSheetInspector(sheet, dependencies) {
  const {
    html,
    sheetRoot,
    components,
    groups,
    groupsById,
    hierarchy,
    resolveSheetFocusTarget,
    renderInteractionEditor,
    getInteractionLibrary,
    renderPropertyPresentationEditor,
    COMPONENTS,
    NEXUS_ATTRIBUTES,
    getNexusRollAliasCandidates,
    NEXUS_RULEBOOK_PROPERTY_DEFINITIONS,
    resolveNexusBinding,
    resolveAliasPath,
    getCustomAliasData,
    getPath,
    getResourceValuePaths,
    clamp,
    isVideoSource,
    isAudioSource,
    isImageSource,
    getTokenImageSource,
    validateGroupParent
  } = dependencies;
    const selectedGroup = groupsById.get(sheet._selectedGroupId);
    const one = resolveSheetFocusTarget({
      selectedIds: sheet._selectedIds,
      focusTargetId: sheet._componentEditorTargetId,
      components,
      selectedGroup
    });
    sheet._componentEditorTargetId = one?.id ?? null;
    sheet._interactionState?.reconcile();
    const componentPanel = sheet._nexusPanelWindows?.get("component")?.panel
      ?? sheet._nexusFloatingPanels?.get("component");
    const componentRoot = componentPanel ?? (html?.[0] ?? sheet.element);
    const inspector = componentRoot?.querySelector?.(".nexus-component-inspector") ?? sheet.element?.querySelector?.(".nexus-component-inspector");
    const empty = componentRoot?.querySelector?.(".nexus-inspector-empty") ?? sheet.element?.querySelector?.(".nexus-inspector-empty");
    if (inspector) inspector.querySelectorAll("[data-component-setting],[data-sync-token-portrait]").forEach(field => {
      if (one) field.dataset.componentTargetId = one.id;
      else delete field.dataset.componentTargetId;
    });
    if (inspector) {
      const interactionEditor = inspector.querySelector("[data-interaction-editor]");
      if (interactionEditor) {
        interactionEditor.dataset.componentId = one?.id ?? "";
        if (one) renderInteractionEditor(interactionEditor, one, sheet._currentLayout?.components ?? [], getInteractionLibrary(sheet.actor), sheet.actor);
        else interactionEditor.replaceChildren();
      }
      const presentationEditor = inspector.querySelector("[data-property-presentation-editor]");
      if (presentationEditor && one) {
        const presentation = one.propertyPresentation ?? one.representation;
        const presentationPath = one.dataPath || presentation?.sourcePath || COMPONENTS[one.type]?.path || "";
        renderPropertyPresentationEditor(presentationEditor, one, presentationPath);
      }
      else presentationEditor?.replaceChildren();
      const aliasWarning = inspector.querySelector("[data-property-alias-conflicts]");
      if (aliasWarning) {
        const candidates = getNexusRollAliasCandidates(sheet.actor);
        const byKey = new Map();
        for (const item of candidates) {
          const key = item.display.toLocaleUpperCase("pt-BR");
          if (!byKey.has(key)) byKey.set(key, new Map());
          byKey.get(key).set(item.target, item);
        }
        const conflicts = [...byKey.entries()].filter(([, values]) => values.size > 1)
          .map(([key, values]) => key + " → " + [...values.values()].map(item => item.label).join(" / "));
        aliasWarning.textContent = conflicts.length
          ? "Abreviações de rolagem ambíguas: " + conflicts.join("; ") + ". Use @caminho.completo para evitar conflitos."
          : "";
        aliasWarning.hidden = !conflicts.length;
      }
      const technicalId = inspector.querySelector("[data-component-technical-id]");
      const technicalType = inspector.querySelector("[data-component-technical-type]");
      if (technicalId) technicalId.value = one?.id ?? "";
      if (technicalType) technicalType.value = one?.type ?? "";
      inspector.querySelectorAll("[data-action-config]").forEach(section => { section.hidden = true; });
      const textTools = inspector.querySelector("[data-text-tools]");
      if (textTools) textTools.hidden = !one || ["token", "asset-image"].includes(one.type);
      const imageSettings = inspector.querySelector("[data-image-settings]");
      if (imageSettings) imageSettings.hidden = one?.type !== "asset-image";
      sheet._syncTextToolbar(inspector, one);
    }
      const behaviorPanel = sheet._nexusPanelWindows?.get("behavior")?.panel
        ?? sheet._nexusFloatingPanels?.get("behavior")
        ?? sheet.element?.querySelector?.('[data-tool-panel="behavior"]');
      const behaviorEditor = behaviorPanel?.querySelector?.("[data-interaction-editor]");
      const behaviorEmpty = behaviorPanel?.querySelector?.("[data-behavior-empty]");
      const behaviorTarget = behaviorPanel?.querySelector?.("[data-behavior-target]");
      if (behaviorEditor) {
        behaviorEditor.dataset.componentId = one?.id ?? "";
        if (one) renderInteractionEditor(behaviorEditor, one, sheet._currentLayout?.components ?? [], getInteractionLibrary(sheet.actor), sheet.actor);
        else behaviorEditor.replaceChildren();
      }
      if (behaviorEmpty) behaviorEmpty.hidden = !!one;
      if (behaviorTarget) behaviorTarget.textContent = one ? (one.customLabel || one.type || "Componente") : "Selecione um componente";
    if (inspector) {
      inspector.hidden = !one && !selectedGroup; if (empty) empty.hidden = !!one || !!selectedGroup;
      const groupInspector=inspector.querySelector("[data-group-inspector]");
      if(groupInspector){groupInspector.hidden=!selectedGroup;if(selectedGroup){for(const [key,value] of [["name",selectedGroup.name??"Grupo"],["backgroundColor",selectedGroup.backgroundColor??"#273443"],["borderColor",selectedGroup.borderColor??"#52647b"],["borderRadius",selectedGroup.borderRadius??8]]){const field=groupInspector.querySelector(`[data-group-setting="${key}"]`);if(field)field.value=value;}const parentSelect=groupInspector.querySelector("[data-group-parent]");if(parentSelect){const options=[["","Sem grupo superior"]];for(const candidate of groups){if(candidate.id===selectedGroup.id||!validateGroupParent(groups,selectedGroup.id,candidate.id))continue;const depth=(id)=>{let value=0,cursor=hierarchy.parentById.get(String(id))??"";while(cursor&&value<20){value++;cursor=hierarchy.parentById.get(cursor)??"";}return value;};options.push([String(candidate.id),`${"— ".repeat(depth(candidate.id))}${candidate.name??"Grupo"}`]);}parentSelect.replaceChildren(...options.map(([value,label])=>{const option=document.createElement("option");option.value=value;option.textContent=label;return option;}));parentSelect.value=String(selectedGroup.parentGroupId??"");}}}
      if(groupInspector&&selectedGroup){
        const values={kind:selectedGroup.kind??"container",layoutMode:selectedGroup.layoutMode??"free",gap:selectedGroup.gap??8,padding:selectedGroup.padding??8,columns:selectedGroup.columns??2,align:selectedGroup.align??"start",showHeader:selectedGroup.showHeader??selectedGroup.kind==="section",title:selectedGroup.title??selectedGroup.name??"Grupo"};
        for(const [key,value] of Object.entries(values)){const field=groupInspector.querySelector('[data-group-setting="'+key+'"]');if(field){if(field.type==="checkbox")field.checked=!!value;else field.value=value;}}
        const mode=values.layoutMode,kind=values.kind;
        groupInspector.querySelectorAll("[data-group-setting-field]").forEach(field=>{
          const key=field.dataset.groupSettingField;
          field.hidden=(key==="gap"&&!["horizontal","vertical","grid"].includes(mode))
            ||(key==="columns"&&mode!=="grid")
            ||(key==="align"&&mode==="free")
            ||(key==="padding"&&kind==="folder");
        });
        groupInspector.querySelector('[data-group-setting-block="section"]')?.toggleAttribute("hidden",kind!=="section");
        const memberCount=groupInspector.querySelector("[data-group-member-count]");
        if(memberCount){const count=hierarchy.descendants.get(String(selectedGroup.id))?.length??0;const childCount=hierarchy.children.get(String(selectedGroup.id))?.length??0;memberCount.textContent=`${count} componentes · ${childCount} subgrupos`;}
      }
      const dataSection = inspector.querySelector("[data-inspector-data]");
      if (dataSection) dataSection.hidden = !!selectedGroup;
      const tabNav=inspector.querySelector("[data-inspector-tabs]"); if(tabNav)tabNav.hidden=!!selectedGroup;
      const layoutSection=inspector.querySelector("[data-inspector-layout]"); if(layoutSection)layoutSection.hidden=!!selectedGroup;
      const cardStyleSection=inspector.querySelector("[data-inspector-card-style]"); if(cardStyleSection)cardStyleSection.hidden=!!selectedGroup;
      const componentStyleSection=inspector.querySelector("[data-inspector-component-style]"); if(componentStyleSection)componentStyleSection.hidden=!!selectedGroup;
      const labelPositionRow=inspector.querySelector("[data-component-label-position]"); if(labelPositionRow)labelPositionRow.hidden=!one || ["token", "sheet-resource", "asset-text", "asset-notes", "asset-image", "asset-link"].includes(one.type) || (!one.customLabel && !["level", "attribute"].includes(COMPONENTS[one.type]?.variant ?? one.sheetVariant));
      const rememberedTab = sheet._componentInspectorTab;
      const activeTab = selectedGroup || !["card", "appearance", "advanced"].includes(rememberedTab) ? "card" : rememberedTab;
      inspector.querySelectorAll("[data-inspector-tab]").forEach(button=>button.classList.toggle("active",button.dataset.inspectorTab===activeTab));
      inspector.querySelectorAll("[data-inspector-tab-panel]").forEach(panel=>{const active=panel.dataset.inspectorTabPanel===activeTab;panel.hidden=!active;panel.classList.toggle("active",active);});
      let effectivePath = null;
      if (one) {
        // Single property picker portal: options are built only by the shared picker.
        const optionsList = document.getElementById("nexus-property-picker-" + String(sheet.id).replace(/[^a-zA-Z0-9_-]/g, ""));
        const pathInput = inspector.querySelector("[data-component-path-input]");
        const defaultPath = String(one.dataPath ?? COMPONENTS[one.type]?.path ?? "");
        if (pathInput) pathInput.value = defaultPath;
        if (optionsList) optionsList.hidden = true;
        for (const [key, value] of [["x", one.x], ["y", one.y], ["width", one.w], ["height", one.h], ["actionType", one.actionType ?? ""], ["actionTargetId", one.actionTargetId ?? ""], ["attributePreset", one.attributePreset ?? "for"], ["rollFormula", one.rollFormula ?? ""], ["actionPath", one.actionPath ?? ""], ["proficiencyLabel0", one.proficiencyLabels?.[0] ?? "Nível 0"], ["proficiencyLabel1", one.proficiencyLabels?.[1] ?? "Nível 1"], ["proficiencyLabel2", one.proficiencyLabels?.[2] ?? "Nível 2"], ["proficiencyLabel3", one.proficiencyLabels?.[3] ?? "Nível 3"], ["imageFit", one.imageFit ?? "contain"], ["imagePosition", one.imagePosition ?? "center"], ["imageOpacity", one.imageOpacity ?? 100], ["currentPath", one.currentPath ?? (String(one.sheetCode).toUpperCase()==="REC"?"":"resources.pv.value")], ["maxPath", one.maxPath ?? (String(one.sheetCode).toUpperCase()==="REC"?"":"resources.pv.max")], ["dataPath", one.dataPath ?? COMPONENTS[one.type]?.path ?? ""], ["text", one.text ?? ""], ["customLabel", one.customLabel ?? one.text ?? ""], ["showLabel", one.showLabel !== false], ["labelPosition", one.labelPosition ?? "top-left"], ["fontSize", one.fontSize ?? sheet._currentLayout?.fontSize ?? 13], ["fontFamily", one.fontFamily ?? sheet._currentLayout?.fontFamily ?? "Inter"], ["headingFontSize", one.headingFontSize ?? ""], ["headingFontFamily", one.headingFontFamily ?? ""], ["rows", one.rows ?? 3], ["columns", one.columns ?? 3], ["placeholder", one.placeholder ?? ""], ["binding", one.binding ?? ""], ["customBinding", one.customBinding ?? ""], ["resourceLabel", one.resourceLabel ?? "Recurso"], ["format", one.format ?? "bar"], ["backgroundColor", one.backgroundColor ?? "#273443"], ["borderColor", one.borderColor ?? "#52647b"], ["borderRadius", one.borderRadius ?? "7"], ["opacity", one.opacity ?? "100"], ["sheetContent1",one.sheetContent1??"PV"], ["sheetContent2",one.sheetContent2??"❤️"], ["sheetColor",one.sheetColor??({PV:"#d94b4b",PM:"#3979d8",PE:"#39a86b"})[String(one.sheetCode??one.sheetContent1??"PV").toUpperCase()]??"#d94b4b"], ["sheetTrackColor",one.sheetTrackColor??"#080d14"], ["sheetOrientation",one.sheetOrientation??"horizontal"], ["previewCurrent",one.previewCurrent??32], ["previewMax",one.previewMax??40], ["tokenImage",one.tokenImage??""], ["tokenFrameMode",one.tokenFrameMode??"solid"], ["tokenFrameSource",one.tokenFrameSource??""], ["tokenFrameColor",one.tokenFrameColor??"#78b7e8"], ["tokenFrameWidth",one.tokenFrameWidth??3], ["tokenShape",one.tokenShape??"circle"], ["tokenOverlay",one.tokenOverlay??""], ["tokenBackgroundColor",one.tokenBackgroundColor??"#202e3e"], ["layerIcon",one.layerIcon??""], ["layerImage",one.layerImage??""]]) {
          inspector.querySelectorAll(`[data-component-setting="${key}"]`).forEach(input => { input.value = value; });
        }
        const showLabelInput = inspector.querySelector('[data-component-setting="showLabel"]');
        if (showLabelInput) showLabelInput.checked = one.showLabel !== false;
        effectivePath = resolveNexusBinding(sheet.actor, one.dataPath ?? COMPONENTS[one.type]?.path ?? "");
        const propertyValueRow = inspector.querySelector("[data-property-value-row]");
        let propertyValueInput = inspector.querySelector("[data-property-value]");
        if (propertyValueRow && propertyValueInput) {
          const aliasInfo = resolveAliasPath(sheet.actor, String(one.dataPath ?? COMPONENTS[one.type]?.path ?? ""));
          const storedAliasSuffix = aliasInfo.suffix === "exib" ? "exibicao" : aliasInfo.suffix;
          const storedAliasRoot = effectivePath.alias
            ? getPath(getCustomAliasData(sheet.actor), effectivePath.alias.key)
            : undefined;
          const defaultAliasSuffix = storedAliasRoot && typeof storedAliasRoot === "object" && Object.hasOwn(storedAliasRoot, "value")
            ? "value"
            : "";
          const storedAliasPath = effectivePath.alias && !aliasInfo.path
            ? [effectivePath.alias.key, storedAliasSuffix || defaultAliasSuffix].filter(Boolean).join(".")
            : "";
          const sourcePropertyPath = effectivePath.virtual ? effectivePath.sourcePath : (storedAliasPath || effectivePath.path);
          const rawBoundValue = storedAliasPath
            ? getPath(getCustomAliasData(sheet.actor), storedAliasPath)
            : sourcePropertyPath === "name" ? sheet.actor.name
              : sourcePropertyPath === "img" ? sheet.actor.img
                : sourcePropertyPath ? getPath(sheet.actor.system ?? {}, sourcePropertyPath) : undefined;
          const propertyPath = String(storedAliasPath || (
            effectivePath.path && rawBoundValue && typeof rawBoundValue === "object" && Object.hasOwn(rawBoundValue, "value")
              ? `${effectivePath.path}.value`
              : effectivePath.path
          ) || sourcePropertyPath || "");
          const value = effectivePath.value ?? rawBoundValue;
          const definition = NEXUS_RULEBOOK_PROPERTY_DEFINITIONS.find(item => item.path === propertyPath);
          const propertyNameNode = inspector.querySelector("[data-component-property-name]");
          if (propertyNameNode) {
            const propertyName = definition?.label ?? effectivePath.alias?.label ?? propertyPath.split(".").at(-1) ?? "Propriedade";
            propertyNameNode.textContent = propertyName;
            propertyNameNode.title = propertyName;
          }
          const aliasType = effectivePath.alias?.type;
          const inferredAliasType = ["number", "boolean", "string"].includes(aliasType) ? aliasType : (["attribute", "resource"].includes(aliasType) ? "number" : "string");
          const skillFormulaMatch = propertyPath.match(/^skills\.([a-zA-Z0-9_-]+)\.formula$/);
          const skillFormulaKey = skillFormulaMatch?.[1] ?? "";
          const skillFormulaMode = !!skillFormulaKey;
          const skillFormula = skillFormulaMode
            ? String(getPath(sheet.actor.system ?? {}, `skills.${skillFormulaKey}.formula`) ?? "")
            : "";
          const storedExpressions = sheet.actor.getFlag?.("nexus", "propertyExpressions") ?? sheet.actor.flags?.nexus?.propertyExpressions ?? {};
          const storedExpression = getPath(storedExpressions, propertyPath);
          const propertyFormulaMode = skillFormulaMode || effectivePath.formulaEditable === true;
          const propertyType = skillFormulaMode ? "number" : (definition?.type ?? (["number", "boolean", "string"].includes(typeof value) ? typeof value : inferredAliasType));
          const canEditPrimitive = ["number", "boolean", "string"].includes(propertyType);
          const hasPath = !!propertyPath && (canEditPrimitive || propertyFormulaMode);
          const inputValue = skillFormulaMode ? skillFormula
            : propertyFormulaMode ? (storedExpression ?? effectivePath.formula ?? (value === undefined || value === null ? "" : value))
            : (storedExpression ?? (value === undefined || value === null ? (propertyType === "number" ? 0 : propertyType === "boolean" ? false : "") : value));
          const valueLabel = propertyValueRow.querySelector("[data-property-value-label]");
          if (valueLabel) valueLabel.textContent = "Valor";
          propertyValueRow.hidden = !one;
          if (hasPath && one.type !== "token") {
            if (propertyValueInput.tagName !== "TEXTAREA") {
              const replacementInput = document.createElement("textarea");
              replacementInput.dataset.propertyValue = ""; replacementInput.className = propertyValueInput.className;
              propertyValueInput.replaceWith(replacementInput); propertyValueInput = replacementInput;
            }
            propertyValueInput.rows = 1;
            propertyValueInput.maxLength = skillFormulaMode ? 500 : 5000;
            propertyValueInput.style.resize = "none";
            propertyValueInput.value = String(inputValue);
            propertyValueInput.dataset.propertyPath = propertyPath;
            propertyValueInput.dataset.propertyKind = propertyType;
            propertyValueInput.disabled = !hasPath || (effectivePath.readOnly === true && !propertyFormulaMode) || (propertyPath === "name" && one.updateSource === false);
            propertyValueInput.removeAttribute("title");
if (!hasPath) propertyValueInput.value = "";
            const lineHeight = Number.parseFloat(getComputedStyle(propertyValueInput).lineHeight) || 16;
            const maxHeight = lineHeight * 5 + 16;
            propertyValueInput.style.height = "auto";
            propertyValueInput.style.height = `${Math.min(propertyValueInput.scrollHeight, maxHeight)}px`;
            propertyValueInput.style.overflowY = propertyValueInput.scrollHeight > maxHeight ? "auto" : "hidden";
          }
        }
        const resourcePaths = getResourceValuePaths(one);
        for (const [selector, path] of [["[data-config-current-value]", resourcePaths.current], ["[data-config-max-value]", resourcePaths.max]]) {
          const field = inspector.querySelector(selector);
          if (field) field.value = path ? (resolveNexusBinding(sheet.actor, path).value ?? 0) : 0;
        }
        const numericResourceConfig = inspector.querySelector("[data-numeric-resource-config]");
        if (numericResourceConfig) numericResourceConfig.hidden = !(["pv","pm","pe","pv-bar","pm-bar","pe-bar","pv-ring","resource-meter","sheet-resource"].includes(one.type));
      }
      const tokenEditor=inspector.querySelector("[data-token-editor]"); if(tokenEditor)tokenEditor.hidden=one?.type!=="token";
      const tokenConfig=inspector.querySelector("[data-token-configuration]"); if(tokenConfig)tokenConfig.hidden=one?.type!=="token";
      const tokenPreview=tokenEditor?.querySelector(".nexus-token-subcanvas");
      const mediaPreview=inspector.querySelector("[data-component-media-preview]");
      if (mediaPreview) {
        mediaPreview.replaceChildren();
        const mediaValue = effectivePath?.value;
        const mediaSource = mediaValue == null ? "" : String(mediaValue).trim();
        const mediaPath = effectivePath?.path ?? "";
        const forceImage = mediaPath === "img" || /(?:^|\.)(?:img|image|portrait|avatar|token)$/i.test(mediaPath) || effectivePath?.alias?.type === "image";
        const mediaType = isVideoSource(mediaSource) ? "video" : isAudioSource(mediaSource) ? "audio" : (isImageSource(mediaSource) && (forceImage || /\.(?:png|jpe?g|gif|webp|avif|svg|bmp|tiff?|ico|heic|heif|jxl)(?:[?#].*)?$/i.test(mediaSource) || /^data:image\//i.test(mediaSource))) ? "image" : "";
        if (one?.type !== "token" && mediaType) {
          const media = document.createElement(mediaType === "image" ? "img" : mediaType);
          media.src = mediaSource;
          if (mediaType === "image") { media.alt = `Prévia de ${mediaPath || "mídia"}`; media.loading = "lazy"; }
          else { media.controls = true; media.preload = "metadata"; }
          mediaPreview.append(media); mediaPreview.hidden = false;
        } else mediaPreview.hidden = true;
      }
      const frameSourceRow=inspector.querySelector("[data-token-frame-source-row]");
      if(frameSourceRow) frameSourceRow.hidden=(one?.tokenFrameMode??"solid")!=="media";
      if(tokenPreview && one?.type==="token") {
        let image=tokenPreview.querySelector(".nexus-token-portrait"), frame=tokenPreview.querySelector(".nexus-token-frame"), overlay=tokenPreview.querySelector(".nexus-token-overlay");
        const source=getTokenImageSource(sheet.actor, one, one.dataPath ? resolveNexusBinding(sheet.actor, one.dataPath).value : ""), video=isVideoSource(source);
        if(image && video!==(image.tagName==="VIDEO")){const next=document.createElement(video?"video":"img");next.className="nexus-token-portrait";if(video){next.autoplay=true;next.muted=true;next.loop=true;next.playsInline=true;}image.replaceWith(next);image=next;}
        if(image){image.src=source;if(image.tagName==="VIDEO")image.load();}
        if(frame){frame.style.borderColor=one.tokenFrameMode==="media"?"transparent":(one.tokenFrameColor??"#78b7e8");frame.style.borderWidth=`${clamp(Number(one.tokenFrameWidth??3),0,16)}px`;frame.replaceChildren();if(one.tokenFrameMode==="media"&&one.tokenFrameSource){const frameVideo=isVideoSource(one.tokenFrameSource),media=document.createElement(frameVideo?"video":"img");media.className="nexus-token-frame-media";media.src=one.tokenFrameSource;if(frameVideo){media.autoplay=true;media.muted=true;media.loop=true;media.playsInline=true;}frame.append(media);}}
        tokenPreview.dataset.shape=one.tokenShape??"circle";tokenPreview.style.setProperty("--nexus-token-bg",one.tokenBackgroundColor??"#202e3e");
        if(overlay){overlay.textContent=one.tokenOverlay??"";overlay.hidden=!one.tokenOverlay;}
      }
      const resourceEditor=inspector.querySelector("[data-sheet-resource-editor]");
      if(resourceEditor)resourceEditor.hidden=one?.type!=="sheet-resource";
      const resourceConfig=inspector.querySelector("[data-sheet-resource-config]");if(resourceConfig)resourceConfig.hidden=one?.type!=="sheet-resource";
      const attributeConfig=inspector.querySelector("[data-sheet-attribute-config]");if(attributeConfig)attributeConfig.hidden=one?.type!=="sheet-attribute";
      if(one?.type==="sheet-attribute"){const preset=inspector.querySelector('[data-component-setting="attributePreset"]');const pathKey=String(one.dataPath??"attributes.for").split(".").at(-1);if(preset)preset.value=one.attributePreset??(NEXUS_ATTRIBUTES.some(attribute=>attribute.key===pathKey)?pathKey:"custom");}
      const resourceRow=inspector.querySelector("[data-component-resource-row]"),formatRow=inspector.querySelector("[data-component-format-row]");
      const isMeter=one?.type==="resource-meter" || one?.type==="asset-meter";
      if(resourceRow)resourceRow.hidden=one?.type!=="resource-meter";
      if(formatRow)formatRow.hidden=!isMeter;
      inspector.querySelectorAll("[data-component-custom-binding]").forEach(row => { row.hidden = one?.type !== "resource-meter" || one?.binding !== "custom"; });
      const identitySection = inspector.querySelector("[data-component-identity]");
      const actorNameRow = inspector.querySelector("[data-component-actor-name]");
      const customLabelRow = inspector.querySelector("[data-component-custom-label]");
      const isNameComponent = ["name", "sheet-name"].includes(one?.type);
      if (actorNameRow) actorNameRow.hidden = true;
      const updateSourceRow=inspector.querySelector("[data-component-update-source]"); if(updateSourceRow) updateSourceRow.hidden=!isNameComponent;
      const updateSourceInput=inspector.querySelector("[data-component-setting=\"updateSource\"]"); if(updateSourceInput) updateSourceInput.checked=one?.updateSource!==false;
      if (customLabelRow) customLabelRow.hidden = !one || ["token", "sheet-resource", "asset-text", "asset-notes", "asset-image", "asset-link"].includes(one.type);
      const showLabelRow = inspector.querySelector("[data-component-show-label]"); if (showLabelRow) showLabelRow.hidden = !one || ["token", "sheet-resource", "asset-text", "asset-notes", "asset-image", "asset-link"].includes(one.type);
      if (identitySection) identitySection.hidden = !isNameComponent;
      const actorNameInput = inspector.querySelector('[data-component-setting="actorName"]'); if (actorNameInput) actorNameInput.value = sheet.actor.name ?? "";
      const dataRow=inspector.querySelector("[data-component-data-row]"); if(dataRow)dataRow.hidden=!one;
      const dataBindingLabel=dataRow?.querySelector("[data-component-path-input]")?.closest("label"); if(dataBindingLabel){const labelText=dataBindingLabel.firstChild; if(labelText?.nodeType===Node.TEXT_NODE) labelText.textContent="Propriedade relacionada";}
      const textRow=inspector.querySelector("[data-component-text-row]"); if(textRow)textRow.hidden=!one;
      const tableSettings=inspector.querySelector("[data-component-table-settings]"); if(tableSettings)tableSettings.hidden=one?.type!=="asset-table";
      const placeholderRow=inspector.querySelector("[data-component-placeholder-row]"); if(placeholderRow)placeholderRow.hidden=!(["asset-field","asset-notes"].includes(one?.type));
      const contentSection=inspector.querySelector("[data-inspector-content]");
      if(contentSection)contentSection.hidden=!Array.from(contentSection.children).some(child=>child.tagName!=="H4"&&!child.hidden);
    }
    sheetRoot?.querySelector?.(".nexus-canvas")?.dispatchEvent(new Event("nexus:selectionchange"));
}
