// Tableau integration layer — all Tableau API calls live here

const Extension = (() => {
  let _worksheet       = null;
  let _dimensionField  = '';
  let _measureField    = '';
  let _unregisterListener  = null;
  let _onBarsReady         = null;   // callback(bars) when data is loaded
  let _onConfigNeeded      = null;   // callback() when config is missing
  let _suppressNextReload  = 0;      // counter: skip this many incoming data-change events

  // ── Public API ──────────────────────────────────────────────────────────────

  async function init(onBarsReady, onConfigNeeded) {
    _onBarsReady    = onBarsReady;
    _onConfigNeeded = onConfigNeeded;

    await tableau.extensions.initializeAsync({ configure });

    const saved = tableau.extensions.settings.getAll();
    if (!saved.worksheetName || !saved.dimensionField || !saved.measureField) {
      _onConfigNeeded();
      configure();
      return;
    }

    _dimensionField = saved.dimensionField;
    _measureField   = saved.measureField;

    const dashboard = tableau.extensions.dashboardContent.dashboard;
    _worksheet = dashboard.worksheets.find(w => w.name === saved.worksheetName);

    if (!_worksheet) {
      _onConfigNeeded();
      configure();
      return;
    }

    _attachDataListener();
    await _loadBars();
  }

  // Open the config dialog
  function configure() {
    const base     = window.location.href.replace(/\/[^/]*$/, '/');
    const popupUrl = base + 'config.html';
    tableau.extensions.ui.displayDialogAsync(popupUrl, '', { height: 420, width: 420 })
      .then(async (result) => {
        if (result === 'save') {
          const saved = tableau.extensions.settings.getAll();
          _dimensionField = saved.dimensionField;
          _measureField   = saved.measureField;

          const dashboard = tableau.extensions.dashboardContent.dashboard;
          _worksheet = dashboard.worksheets.find(w => w.name === saved.worksheetName);

          if (_unregisterListener) { _unregisterListener(); _unregisterListener = null; }
          _attachDataListener();
          await _loadBars();
        }
      })
      .catch(() => { /* dialog dismissed */ });
  }

  // Apply an exclusion filter: keep only values NOT in eliminatedLabels
  async function excludeValue(allLabels, eliminatedLabels) {
    if (!_worksheet) return;

    const keepValues = allLabels.filter(l => !eliminatedLabels.includes(l));

    try {
      _suppressNextReload++;
      if (keepValues.length === 0) {
        await _worksheet.clearFilterAsync(_dimensionField);
      } else {
        await _worksheet.applyFilterAsync(
          _dimensionField,
          keepValues,
          tableau.FilterUpdateType.Replace
        );
      }
    } catch (e) {
      _suppressNextReload = Math.max(0, _suppressNextReload - 1);
      console.warn('BarPong: filter apply failed', e);
    }
  }

  // Clear any filters this extension applied (used on game reset)
  async function clearFilter() {
    if (!_worksheet) return;
    try {
      _suppressNextReload++;
      await _worksheet.clearFilterAsync(_dimensionField);
    } catch (e) {
      _suppressNextReload = Math.max(0, _suppressNextReload - 1);
      console.warn('BarPong: filter clear failed', e);
    }
  }

  // ── Private ──────────────────────────────────────────────────────────────────

  function _attachDataListener() {
    if (!_worksheet) return;
    _unregisterListener = _worksheet.addEventListener(
      tableau.TableauEventType.SummaryDataChanged,
      async () => {
        if (_suppressNextReload > 0) { _suppressNextReload--; return; }
        await _loadBars();
      }
    );
  }

  async function _loadBars() {
    if (!_worksheet) return;

    let dataTable;
    try {
      dataTable = await _worksheet.getSummaryDataAsync();
    } catch (e) {
      console.error('BarPong: could not read worksheet data', e);
      return;
    }

    const columns = dataTable.columns;
    const dimIdx  = columns.findIndex(c => c.fieldName === _dimensionField);
    const mesIdx  = columns.findIndex(c => c.fieldName === _measureField);

    if (dimIdx === -1 || mesIdx === -1) {
      console.warn('BarPong: configured fields not found in data', { _dimensionField, _measureField });
      _onConfigNeeded();
      configure();
      return;
    }

    const saved    = tableau.extensions.settings.getAll();
    const sortOrder = saved.sortOrder || 'data';
    const maxBars   = parseInt(saved.maxBars, 10) || 50;

    let bars = dataTable.data
      .map(row => ({
        label: row[dimIdx].formattedValue,
        value: Math.abs(parseFloat(row[mesIdx].value) || 0),
        hits:  0,
        hitFlashUntil: 0,
      }))
      .filter(b => b.value > 0);

    if (bars.length === 0) {
      console.warn('BarPong: no data rows with positive measure value');
      return;
    }

    if (sortOrder === 'asc')  bars.sort((a, b) => a.value - b.value);
    if (sortOrder === 'desc') bars.sort((a, b) => b.value - a.value);

    if (bars.length > maxBars) bars = bars.slice(0, maxBars);

    _onBarsReady(bars);
  }

  return { init, configure, excludeValue, clearFilter };
})();
