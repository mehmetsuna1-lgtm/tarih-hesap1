// Veri depolama anahtarı
const STORAGE_KEY = 'expiryTracker_products';

// Bugünün tarihini YYYY-MM-DD formatında al (yerel saat)
function getToday() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
}

// 7 gün sonrasının tarihini al
function getSevenDaysLater() {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
}

// Tarihi Türkçe formatla
function formatDate(dateStr) {
    if (!dateStr) return '-';
    var d = new Date(dateStr + 'T12:00:00');
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('tr-TR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
}

// Para formatla
function formatMoney(val) {
    if (val === undefined || val === null || isNaN(parseFloat(val))) return '0,00';
    return parseFloat(val).toFixed(2).replace('.', ',');
}

// localStorage'dan ürünleri yükle (eski verilerde varsayılan değerler ata)
function loadProducts() {
    try {
        var data = localStorage.getItem(STORAGE_KEY);
        var arr = data ? JSON.parse(data) : [];
        arr.forEach(function(p) {
            if (p.quantity === undefined || p.quantity === null) p.quantity = 1;
            if (p.alisFiyati === undefined || p.alisFiyati === null) p.alisFiyati = 0;
            if (p.satisFiyati === undefined || p.satisFiyati === null) p.satisFiyati = 0;
            if (p.totalKarEden === undefined || p.totalKarEden === null) p.totalKarEden = 0;
        });
        return arr;
    } catch (e) {
        return [];
    }
}

// Ürünleri localStorage'a kaydet
function saveProducts(products) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
}

// Ürünleri kategorilere ayır (miktar > 0 olanlar; stok bitenler ayrı)
function categorizeProducts(products) {
    var today = getToday();
    var sevenDays = getSevenDaysLater();
    var expired = [];
    var todayExpiring = [];
    var soonExpiring = [];
    var outOfStock = [];

    products.forEach(function(p) {
        var qty = parseInt(p.quantity, 10) || 0;
        if (qty <= 0) {
            outOfStock.push(p);
            return;
        }
        var exp = p.expiryDate;
        if (!exp) return;
        if (exp < today) expired.push(p);
        else if (exp === today) todayExpiring.push(p);
        else if (exp <= sevenDays) soonExpiring.push(p);
    });

    return { expired, todayExpiring, soonExpiring, outOfStock };
}

// Liste elemanı oluştur
function createProductItem(product, showDelete, showSale) {
    if (showDelete === undefined) showDelete = false;
    if (showSale === undefined) showSale = true;
    var li = document.createElement('li');
    var today = getToday();
    var sevenDays = getSevenDaysLater();
    var exp = product.expiryDate || '';
    var qty = parseInt(product.quantity, 10) || 0;

    if (qty <= 0) li.classList.add('out-of-stock');
    else if (exp < today) li.classList.add('expired');
    else if (exp === today) li.classList.add('today');
    else if (exp <= sevenDays) li.classList.add('soon');

    var alis = parseFloat(product.alisFiyati) || 0;
    var satis = parseFloat(product.satisFiyati) || 0;
    var karAdet = satis - alis;
    var potansiyelKar = karAdet * qty;
    var eldeEdilenKar = parseFloat(product.totalKarEden) || 0;
    var fiyatHtml = (alis > 0 || satis > 0 || eldeEdilenKar > 0) ?
        '<div class="product-prices">' +
        '<span class="price-alis">Alış: ' + formatMoney(alis) + ' ₺</span>' +
        '<span class="price-satis">Satış: ' + formatMoney(satis) + ' ₺</span>' +
        '<span class="price-kar">Kar/Adet: ' + formatMoney(karAdet) + ' ₺</span>' +
        (eldeEdilenKar > 0 ? '<span class="price-kar price-earned">Eden: ' + formatMoney(eldeEdilenKar) + ' ₺</span>' : '') +
        (potansiyelKar > 0 ? '<span class="price-potential">Potansiyel: ' + formatMoney(potansiyelKar) + ' ₺</span>' : '') +
        '</div>' : '';
    var html = '<div class="product-info">' +
        '<span class="product-name">' + escapeHtml(product.name) + '</span>' +
        '<div class="product-date">Son kullanma: ' + formatDate(product.expiryDate || '') + '</div>' +
        fiyatHtml +
        (product.notes ? '<div class="product-notes">' + escapeHtml(product.notes) + '</div>' : '') +
        '</div>';
    html += '<div class="product-actions">';
    if (qty > 0 && showSale) {
        html += '<span class="product-quantity">Stok: ' + qty + '</span>' +
            '<input type="number" class="sale-input" min="1" max="' + qty + '" value="1" data-id="' + product.id + '" placeholder="Adet">' +
            '<button type="button" class="btn btn-sale" data-id="' + product.id + '">Satış Yap</button>';
    } else if (qty <= 0) {
        html += '<span class="product-quantity">Stok: 0</span>';
    }
    if (showDelete) {
        html += '<button class="btn btn-delete" data-id="' + product.id + '">Sil</button>';
    }
    html += '</div>';
    li.innerHTML = html;
    return li;
}

function escapeHtml(text) {
    if (!text) return '';
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Tarih string'ini YYYY-MM-DD formatına çevir
function parseDateStr(str) {
    if (!str || typeof str !== 'string') return null;
    str = str.trim();
    if (!str) return null;
    var m;
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
    if ((m = str.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/))) {
        return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    }
    if ((m = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) {
        return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    }
    if ((m = str.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/))) {
        return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    }
    return null;
}

// CSV veya tab-separated metinden ürün listesi çıkar
function parseImportText(text) {
    var lines = text.split(/\r?\n/).filter(function(l) { return l.trim(); });
    var products = [];
    var headerMap = { name: -1, quantity: -1, alisFiyati: -1, satisFiyati: -1, expiryDate: -1, notes: -1 };

    for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        var sep = line.indexOf('\t') >= 0 ? '\t' : (line.indexOf(';') >= 0 ? ';' : ',');
        var cols = line.split(sep).map(function(c) { return c.trim().replace(/^["']|["']$/g, ''); });

        if (i === 0 && cols.length > 0) {
            var first = (cols[0] || '').toLowerCase().replace(/[ıiİI]/g, 'i').replace(/[üuÜU]/g, 'u');
            var looksLikeHeader = !/^\d{1,2}[\.\/\-]\d{1,2}/.test(first) && (first.indexOf('urun') >= 0 || first.indexOf('name') >= 0 || first.indexOf('ad') >= 0 || first.indexOf('product') >= 0 || first.indexOf('rün') >= 0);
            if (looksLikeHeader) {
                for (var j = 0; j < cols.length; j++) {
                    var h = (cols[j] || '').toLowerCase();
                    if (/urun|name|product|ad\b|rün/.test(h)) headerMap.name = j;
                    else if (/miktar|adet|quantity|stok|qty/.test(h)) headerMap.quantity = j;
                    else if (/alış|alis|maliyet|cost/.test(h)) headerMap.alisFiyati = j;
                    else if (/satış|satis|sale/.test(h)) headerMap.satisFiyati = j;
                    else if (/tarih|skt|expiry|son.kullanma/.test(h)) headerMap.expiryDate = j;
                    else if (/not|notes|aciklama|açıklama/.test(h)) headerMap.notes = j;
                }
                continue;
            }
        }

        var name = (headerMap.name >= 0 ? cols[headerMap.name] : cols[0]) || '';
        var dateStr, notes, qtyVal = 1, alisVal = 0, satisVal = 0;
        if (headerMap.expiryDate >= 0) {
            dateStr = cols[headerMap.expiryDate] || '';
            notes = headerMap.notes >= 0 ? (cols[headerMap.notes] || '') : '';
            qtyVal = headerMap.quantity >= 0 ? (parseInt((cols[headerMap.quantity] || '1').replace(/\D/g, ''), 10) || 1) : 1;
            alisVal = headerMap.alisFiyati >= 0 ? (parseFloat((cols[headerMap.alisFiyati] || '0').replace(',', '.')) || 0) : 0;
            satisVal = headerMap.satisFiyati >= 0 ? (parseFloat((cols[headerMap.satisFiyati] || '0').replace(',', '.')) || 0) : 0;
        } else {
            var col1 = cols[1] || '';
            if (parseDateStr(col1)) {
                dateStr = col1;
                notes = cols[2] || '';
            } else if (cols.length >= 5) {
                qtyVal = parseInt((col1 || '1').replace(/\D/g, ''), 10) || 1;
                alisVal = parseFloat((cols[2] || '0').replace(',', '.')) || 0;
                satisVal = parseFloat((cols[3] || '0').replace(',', '.')) || 0;
                dateStr = cols[4] || '';
                notes = cols[5] || '';
            } else {
                qtyVal = parseInt((col1 || '1').replace(/\D/g, ''), 10) || 1;
                dateStr = cols[2] || '';
                notes = cols[3] || '';
            }
        }
        var expiryDate = parseDateStr(dateStr);
        if (name && expiryDate) {
            products.push({ name: name.trim(), quantity: qtyVal, alisFiyati: alisVal, satisFiyati: satisVal, expiryDate: expiryDate, notes: notes });
        }
    }
    return products;
}

// İçe aktarılan ürünleri kaydet ve sonucu göster
function importProducts(newProducts, resultEl) {
    var existing = loadProducts();
    var added = 0;
    newProducts.forEach(function(p) {
        existing.push({
            id: Date.now().toString() + '-' + Math.random().toString(36).slice(2),
            name: p.name,
            quantity: parseInt(p.quantity, 10) || 1,
            alisFiyati: parseFloat(p.alisFiyati) || 0,
            satisFiyati: parseFloat(p.satisFiyati) || 0,
            totalKarEden: 0,
            expiryDate: p.expiryDate,
            notes: p.notes || ''
        });
        added++;
    });
    saveProducts(existing);
    renderAlerts();
    var activeBtn = document.querySelector('.filter-btn.active');
    renderAllProducts(activeBtn && activeBtn.dataset.filter || 'all');

    if (resultEl) {
        resultEl.textContent = added + ' ürün başarıyla içe aktarıldı.';
        resultEl.classList.remove('hidden');
        resultEl.classList.add('success');
        resultEl.classList.remove('error');
        setTimeout(function() { resultEl.classList.add('hidden'); }, 4000);
    }
    return added;
}

// Alert listelerini doldur
function renderAlerts() {
    var products = loadProducts();
    var cat = categorizeProducts(products);

    function renderList(listEl, emptyEl, items, showSale) {
        if (!listEl) return;
        listEl.innerHTML = '';
        items.forEach(function(p) {
            var li = createProductItem(p, true, showSale !== false);
            listEl.appendChild(li);
        });
        if (emptyEl) emptyEl.classList.toggle('hidden', items.length > 0);
    }

    renderList(document.getElementById('outOfStockList'), document.getElementById('outOfStockEmpty'), cat.outOfStock, false);
    renderList(document.getElementById('expiredList'), document.getElementById('expiredEmpty'), cat.expired);
    renderList(document.getElementById('todayList'), document.getElementById('todayEmpty'), cat.todayExpiring);
    renderList(document.getElementById('soonList'), document.getElementById('soonEmpty'), cat.soonExpiring);
    renderSummary();
}

// Tüm ürünler listesini doldur
function renderAllProducts(filter) {
    filter = filter || 'all';
    var products = loadProducts();
    var cat = categorizeProducts(products);

    var filtered = products;
    if (filter === 'expired') filtered = cat.expired;
    else if (filter === 'today') filtered = cat.todayExpiring;
    else if (filter === 'soon') filtered = cat.soonExpiring;
    else if (filter === 'outOfStock') filtered = cat.outOfStock;

    var listEl = document.getElementById('allProductsList');
    if (!listEl) return;
    listEl.innerHTML = '';
    filtered.forEach(function(p) {
        var li = createProductItem(p, true, true);
        listEl.appendChild(li);
    });
    renderSummary();
}

function showSaleToast(productName, kar, adet) {
    var toast = document.getElementById('saleToast');
    if (!toast) return;
    toast.textContent = adet + ' adet satıldı! Kar: ' + formatMoney(kar) + ' ₺';
    toast.classList.remove('hidden');
    setTimeout(function() { toast.classList.add('hidden'); }, 3000);
}

function renderSummary() {
    var products = loadProducts();
    var totalEarned = 0;
    var totalPotential = 0;
    products.forEach(function(p) {
        totalEarned += parseFloat(p.totalKarEden) || 0;
        var qty = parseInt(p.quantity, 10) || 0;
        var karAdet = (parseFloat(p.satisFiyati) || 0) - (parseFloat(p.alisFiyati) || 0);
        totalPotential += karAdet * qty;
    });
    var el1 = document.getElementById('totalEarnedProfit');
    var el2 = document.getElementById('totalPotentialProfit');
    if (el1) el1.textContent = formatMoney(totalEarned) + ' ₺';
    if (el2) el2.textContent = formatMoney(totalPotential) + ' ₺';
}

document.addEventListener('DOMContentLoaded', function() {

// Sil ve Satış butonları (event delegation)
document.addEventListener('click', function(e) {
    if (e.target.classList.contains('btn-delete') && e.target.dataset.id) {
        var id = e.target.dataset.id;
        var products = loadProducts().filter(function(p) { return p.id !== id; });
        saveProducts(products);
        renderAlerts();
        var activeBtn = document.querySelector('.filter-btn.active');
        renderAllProducts(activeBtn && activeBtn.dataset.filter || 'all');
    } else if (e.target.classList.contains('btn-sale') && e.target.dataset.id) {
        var id = e.target.dataset.id;
        var row = e.target.closest('li');
        var input = row ? row.querySelector('.sale-input') : null;
        var sold = input ? parseInt(input.value, 10) : 1;
        if (isNaN(sold) || sold < 1) return;
        var products = loadProducts();
        var p = products.find(function(x) { return x.id === id; });
        if (!p) return;
        var qty = parseInt(p.quantity, 10) || 0;
        if (sold > qty) sold = qty;
        p.quantity = Math.max(0, qty - sold);
        var alis = parseFloat(p.alisFiyati) || 0;
        var satis = parseFloat(p.satisFiyati) || 0;
        var karBuSatis = (satis - alis) * sold;
        p.totalKarEden = (parseFloat(p.totalKarEden) || 0) + karBuSatis;
        saveProducts(products);
        showSaleToast(p.name, karBuSatis, sold);
        renderAlerts();
        var activeBtn = document.querySelector('.filter-btn.active');
        renderAllProducts(activeBtn && activeBtn.dataset.filter || 'all');
    }
});

// Form gönderimi
document.getElementById('productForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('productName').value.trim();
    const expiryDate = document.getElementById('expiryDate').value;
    const notes = document.getElementById('notes').value.trim();

    if (!name || !expiryDate) return;

    var qty = parseInt(document.getElementById('quantity').value, 10) || 1;
    if (qty < 1) qty = 1;
    var products = loadProducts();
    var alisFiyati = parseFloat(document.getElementById('alisFiyati').value) || 0;
    var satisFiyati = parseFloat(document.getElementById('satisFiyati').value) || 0;
    products.push({
        id: Date.now().toString(),
        name: name,
        quantity: qty,
        alisFiyati: alisFiyati,
        satisFiyati: satisFiyati,
        totalKarEden: 0,
        expiryDate: expiryDate,
        notes: notes || ''
    });
    saveProducts(products);

    document.getElementById('productForm').reset();
    renderAlerts();
    var activeBtn = document.querySelector('.filter-btn.active');
        renderAllProducts(activeBtn && activeBtn.dataset.filter || 'all');
});

// Mağaza entegrasyonu: CSV dosyası
var dropZone = document.getElementById('dropZone');
var csvInput = document.getElementById('csvInput');
if (dropZone && csvInput) {
    dropZone.addEventListener('click', function() { csvInput.click(); });
    dropZone.addEventListener('dragover', function(e) { e.preventDefault(); dropZone.classList.add('dragover'); });
    dropZone.addEventListener('dragleave', function() { dropZone.classList.remove('dragover'); });
    dropZone.addEventListener('drop', function(e) {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        var files = e.dataTransfer && e.dataTransfer.files;
        if (files && files[0]) handleCsvFile(files[0]);
    });
    csvInput.addEventListener('change', function() {
        if (csvInput.files && csvInput.files[0]) handleCsvFile(csvInput.files[0]);
        csvInput.value = '';
    });
}

function handleCsvFile(file) {
    var resultEl = document.getElementById('importResult');
    var reader = new FileReader();
    reader.onload = function() {
        var products = parseImportText(reader.result);
        if (products.length === 0) {
            if (resultEl) {
                resultEl.textContent = 'Geçerli ürün bulunamadı. Format: Ürün Adı [Tab/Virgül] Tarih (GG.AA.YYYY) [Tab/Virgül] Not';
                resultEl.classList.remove('hidden');
                resultEl.classList.add('error');
            }
        } else {
            importProducts(products, resultEl);
        }
    };
    reader.readAsText(file, 'UTF-8');
}

// Yapıştır ile içe aktarma
var pasteImportBtn = document.getElementById('pasteImportBtn');
var pasteArea = document.getElementById('pasteArea');
if (pasteImportBtn && pasteArea) {
    pasteImportBtn.addEventListener('click', function() {
        var resultEl = document.getElementById('importResult');
        var products = parseImportText(pasteArea.value);
        if (products.length === 0) {
            if (resultEl) {
                resultEl.textContent = 'Geçerli ürün bulunamadı. Her satır: Ürün Adı [Tab] Tarih (GG.AA.YYYY) [Tab] Not';
                resultEl.classList.remove('hidden');
                resultEl.classList.add('error');
            }
        } else {
            importProducts(products, resultEl);
            pasteArea.value = '';
        }
    });
}

// Örnek CSV şablonu indir
var downloadTemplate = document.getElementById('downloadTemplate');
if (downloadTemplate) {
    downloadTemplate.addEventListener('click', function(e) {
        e.preventDefault();
        var csv = 'Urun Adi,Miktar,Alis Fiyati,Satis Fiyati,Son Kullanma Tarihi,Not\nSut,10,5,8,31.12.2025,Buzdolabinda sakla\nYogurt,5,3,5,15.01.2026,\nIlac,3,15,25,20.03.2026,Gunde 2 kez';
        var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'ornek_urun_listesi.csv';
        a.click();
        URL.revokeObjectURL(a.href);
    });
}

// Filtre butonları
document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderAllProducts(btn.dataset.filter);
    });
});

// İlk yükleme
renderAlerts();
renderAllProducts();

});
