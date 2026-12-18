/*!
 * outlookEmail Runtime Bahasa Indonesia UI Translator (lang-id.js)
 * Translates Mandarin UI text, placeholders, and titles at runtime using
 * TreeWalker + MutationObserver while strictly excluding email bodies & subjects.
 */
(function () {
  'use strict';

  if (window.__OUTLOOK_EMAIL_LANG_ID_LOADED__) return;
  window.__OUTLOOK_EMAIL_LANG_ID_LOADED__ = true;

  var CJK_RE = /[\u3002\u3400-\u9fff\uf900-\ufaff]/;

  // Selectors whose subtree / content must NEVER be translated (email bodies, subjects, previews, raw MIME)
  var EXCLUDED_CONTAINER_SELECTOR = [
    'iframe',
    '.fullscreen-email-content',
    '#fullscreenEmailContent',
    '.raw-email-content',
    '#rawEmailContent',
    '.email-subject',
    '.email-preview',
    '.email-detail-subject',
    '.email-body-text',
    '#fullscreenEmailTitle',
    '.email-item-subject',
    '.email-item-body',
    '.detail-subject',
    '.iframe-container',
    '.email-recipient',
    '.email-attachment-item__name',
    '.attachment-name',
    '.account-email',
    '#currentAccountEmail'
  ].join(',');

  var EXCLUDED_TAGS = {
    SCRIPT: true,
    STYLE: true,
    NOSCRIPT: true,
    IFRAME: true,
    TEXTAREA: true,
    CODE: true
  };

  var TRANSLATABLE_ATTRS = [
    'placeholder',
    'title',
    'aria-label',
    'data-default-label',
    'data-unavailable-label'
  ];

  var MONTHS_ID = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ];

  // Complete Mandarin -> Bahasa Indonesia UI dictionary
  var DICT = {
  "。": ".",
  " (临时)": " (Sementara)",
  " [详情]": " [Detail]",
  "${Math.floor(diffDays / 30)} 月前": "${Math.floor(diffDays / 30)} bulan lalu",
  "${Number(channel.pending_count)} 项待处理": "${Number(channel.pending_count)} tertunda",
  "${Number(channel.reference_count || 0)} 个邮箱": "${Number(channel.reference_count || 0)} email",
  "${Number(channel.reference_count)} 个关联": "${Number(channel.reference_count)} relasi",
  "${accountEmail || '该账号'} 的转发日志": "Log penerusan ${accountEmail || '该账号'}",
  "${accountEmail} 刷新失败": "${accountEmail} gagal disegarkan",
  "${accountEmail} 重试失败": "${accountEmail} gagal dicoba ulang",
  "${accountEmail} 重试完成": "${accountEmail} selesai dicoba ulang",
  "${actionLabel}中...": "Sedang ${actionLabel}...",
  "${action}失败": "${action} gagal",
  "${action}成功": "${action} berhasil",
  "${action}账号失败": "Gagal ${action} akun",
  "${attachments.length} 个": "${attachments.length} berkas",
  "${channels.channels.length} 个通知渠道，${policies.policies.filter(p => p.mode !== 'inherit').length} 条转发规则": "${channels.channels.length} kanal notifikasi, ${policies.policies.filter(p => p.mode !== 'inherit').length} aturan penerusan",
  "${currentAccount}${isTempEmailGroup ? ' (临时)' : ''}": "${currentAccount}${isTempEmailGroup ? ' (Sementara)' : ''}",
  "${data.email || '-'} ${data.status === 'failed' ? '刷新失败' : getRefreshSuccessMessage(data)}": "${data.email || '-'} ${data.status === 'failed' ? 'Gagal Segarkan' : getRefreshSuccessMessage(data)}",
  "${days}天前": "${days} hari lalu",
  "${diffDays} 天前": "${diffDays} hari lalu",
  "${diffHours} 小时前": "${diffHours} jam lalu",
  "${diffMins} 分钟前": "${diffMins} menit lalu",
  "${email} (临时)": "${email} (Sementara)",
  "${escapeHtml(account.email)}，长按拖动排序，也可按上下方向键调整": "${escapeHtml(account.email)}, tekan lama dan seret untuk mengurutkan, atau gunakan tombol panah atas/bawah",
  "${failureMessage}，请检查网络后重试": "${failureMessage}, periksa jaringan lalu coba lagi",
  "${getFolderDisplayName(currentFolder)}为空": "${getFolderDisplayName(currentFolder)} kosong",
  "${hint}。此提示每个新版本只会显示一次。": "${hint}. Pemberitahuan ini hanya muncul sekali setiap versi baru.",
  "${hours}小时前": "${hours} jam lalu",
  "${minutes}分钟前": "${minutes} menit lalu",
  "${preview.email_address}\n${path}\n${preview.eligible ? (targets ? '通知目标：' + targets : '不发送通知') : preview.reason}\n邮件关键词：${preview.keywords || '不限'}\n来信发件人：${preview.senders || '不限'}": "${preview.email_address}\n${path}\n${preview.eligible ? (targets ? 'Tujuan Notifikasi: ' + targets : 'Jangan kirim notifikasi') : preview.reason}\nKata Kunci Email: ${preview.keywords || 'Tanpa batas'}\nPengirim Email Masuk: ${preview.senders || 'Tanpa batas'}",
  "${renderCloudflareGlobalFilterBar()}${renderEmptyStateMarkup('⚠️', '网络错误，请重试', {\n                    onAction: 'loadCloudflareGlobalMessages()',\n                    actionTitle: '刷新邮件列表'\n                })}": "${renderCloudflareGlobalFilterBar()}${renderEmptyStateMarkup('⚠️', 'Galat jaringan, silakan coba lagi', {\n                    onAction: 'loadCloudflareGlobalMessages()',\n                    actionTitle: 'Segarkan Daftar Email'\n                })}",
  "${renderCloudflareGlobalFilterBar()}${renderEmptyStateMarkup('⚠️', data.error || '加载失败', {\n                        onAction: 'loadCloudflareGlobalMessages()',\n                        actionTitle: '刷新邮件列表'\n                    })}": "${renderCloudflareGlobalFilterBar()}${renderEmptyStateMarkup('⚠️', data.error || 'Gagal memuat', {\n                        onAction: 'loadCloudflareGlobalMessages()',\n                        actionTitle: 'Segarkan Daftar Email'\n                    })}",
  "${sourceName}（可多选）": "${sourceName} (Bisa pilih banyak)",
  "${target}: ${failure.error || '创建失败'}": "${target}: ${failure.error || 'Gagal membuat'}",
  "${taskLabel}完成：成功 ${successCount}，失败 ${failedCount}": "${taskLabel} selesai: berhasil ${successCount}, gagal ${failedCount}",
  "${taskLabel}日志连接异常断开": "Koneksi log ${taskLabel} terputus",
  "${taskLabel}请求失败": "Permintaan ${taskLabel} gagal",
  "${taskLabel}过程中出现错误": "Terjadi galat saat ${taskLabel}",
  "')\">查看错误": "')\">Lihat Galat",
  "(临时)": "(Sementara)",
  ".default（推荐）": ".default (Disarankan)",
  "/ ${totalPages} 页": "/ ${totalPages} hal",
  "/ 1 页": "/ 1 hal",
  "0 表示不限制时间范围。": "0 berarti tanpa batas rentang waktu.",
  "1 小时": "1 Jam",
  "126 邮箱通常使用 SMTP 授权码，默认 SSL 465。": "Email 126 umumnya memakai kode otorisasi SMTP, bawaan SSL 465.",
  "126邮箱": "Email 126",
  "163 邮箱通常使用 SMTP 授权码，默认 SSL 465。": "Email 163 umumnya memakai kode otorisasi SMTP, bawaan SSL 465.",
  "163邮箱": "Email 163",
  "180 天": "180 Hari",
  "24 小时": "24 Jam",
  "2925邮箱": "Email 2925",
  "30 天": "30 Hari",
  "4–32 位英文字母或数字，区分大小写。设置后，访客需输入访问码才能查看邮箱。": "4–32 huruf Latin atau angka, peka huruf besar/kecil. Jika diatur, pengunjung wajib memasukkan kode akses untuk melihat email.",
  "7 天": "7 Hari",
  "90 天": "90 Hari",
  ": ${test.domains.length} 个域名": ": ${test.domains.length} domain",
  ": 总计 ${test.count} 条记录": ": total ${test.count} data",
  "AI API 地址": "URL API AI",
  "AI 智能生成": "Buat Otomatis AI",
  "AI 模型": "Model AI",
  "AI 清洗后用户名数量为 {len(usernames)} 个，必须等于 {expected_count} 个": "Jumlah nama pengguna AI setelah dibersihkan adalah {len(usernames)}, harus sama dengan {expected_count}",
  "AI 生成用户名失败": "Gagal membuat nama pengguna dengan AI",
  "AI 用户名测试失败": "Uji nama pengguna AI gagal",
  "AI 用户名测试完成": "Uji nama pengguna AI selesai",
  "AI 用户名生成响应不是有效 JSON: {exc}": "Respons pembuatan nama pengguna AI bukan JSON yang valid: {exc}",
  "AI 用户名生成响应缺少用户名列表": "Respons pembuatan nama pengguna AI tidak memuat daftar nama pengguna",
  "AI 用户名生成结果为空或不可用": "Hasil pembuatan nama pengguna AI kosong atau tidak tersedia",
  "AI 用户名生成请求失败: {exc}": "Permintaan pembuatan nama pengguna AI gagal: {exc}",
  "AI 返回用户名数量为 {raw_count} 个，必须等于 {expected_count} 个": "Jumlah nama pengguna dari AI adalah {raw_count}, harus sama dengan {expected_count}",
  "API Key 无效": "API Key tidak valid",
  "API 可用别名查询": "Cek Alias via API",
  "API 请求失败: {response.status_code}": "Permintaan API gagal: {response.status_code}",
  "Apple 主号": "Akun Utama Apple",
  "Apple 登录密码": "Sandi Masuk Apple",
  "Apple 管理连接与 IMAP 收信分别配置。收信账号请使用 App 专用密码；隐藏邮件地址需要 iCloud+。": "Koneksi manajemen Apple dan penerimaan IMAP dikonfigurasi terpisah. Gunakan Sandi Khusus Aplikasi untuk akun penerima; Sembunyikan Email Saya memerlukan iCloud+.",
  "Apple 要求双重验证，请输入本次验证码。": "Apple memerlukan autentikasi dua faktor, masukkan kode verifikasi saat ini.",
  "CF Worker 默认": "Bawaan CF Worker",
  "CF 具体邮箱": "Email CF Tertentu",
  "CF 地址无需导入本地。新增关联仅处理后续新邮件，同一封邮件对同一渠道只投递一次。": "Alamat CF tidak perlu diimpor ke lokal. Relasi baru hanya memproses email baru berikutnya, dan tiap email hanya dikirim sekali per kanal.",
  "CF 域名": "Domain CF",
  "CF 完整域名": "Domain Lengkap CF",
  "CF 邮箱": "Email CF",
  "CSRF 校验失败，请刷新页面后重试": "Validasi CSRF gagal, muat ulang halaman lalu coba lagi",
  "Client ID 无效：请检查 client_id 配置是否正确": "Client ID tidak valid: periksa apakah konfigurasi client_id sudah benar",
  "Cloudflare AI 用户名功能未启用": "Fitur nama pengguna AI Cloudflare belum diaktifkan",
  "Cloudflare API 响应不是有效 JSON": "Respons API Cloudflare bukan JSON yang valid",
  "Cloudflare API 响应格式不支持": "Format respons API Cloudflare tidak didukung",
  "Cloudflare API 响应缺少地址列表": "Respons API Cloudflare tidak memuat daftar alamat",
  "Cloudflare API 响应缺少邮件列表": "Respons API Cloudflare tidak memuat daftar email",
  "Cloudflare 临时邮箱": "Email Sementara Cloudflare",
  "Cloudflare 临时邮箱创建成功": "Email sementara Cloudflare berhasil dibuat",
  "Cloudflare 临时邮箱设置": "Pengaturan Email Sementara Cloudflare",
  "Cloudflare 全部 · ${channelLabel}": "Cloudflare Semua · ${channelLabel}",
  "Cloudflare 全部 · ${channelLabel} · ${data.queried_email}": "Cloudflare Semua · ${channelLabel} · ${data.queried_email}",
  "Cloudflare 全部 · ${currentCloudflareGlobalChannelName || currentCloudflareGlobalChannelId}": "Cloudflare Semua · ${currentCloudflareGlobalChannelName || currentCloudflareGlobalChannelId}",
  "Cloudflare 渠道": "Kanal Cloudflare",
  "Cloudflare 渠道不可用": "Kanal Cloudflare tidak tersedia",
  "Cloudflare 渠道不可用，不能创建邮箱": "Kanal Cloudflare tidak tersedia, tidak dapat membuat email",
  "Cloudflare 渠道不存在": "Kanal Cloudflare tidak ditemukan",
  "Cloudflare 渠道已保存": "Kanal Cloudflare disimpan",
  "Cloudflare 渠道已创建": "Kanal Cloudflare dibuat",
  "Cloudflare 渠道已删除": "Kanal Cloudflare dihapus",
  "Cloudflare 渠道已更新": "Kanal Cloudflare diperbarui",
  "Cloudflare 渠道归属不存在，请重新导入或创建邮箱": "Asal kanal Cloudflare tidak ditemukan, impor ulang atau buat email baru",
  "Cloudflare 渠道配置缺失": "Konfigurasi kanal Cloudflare belum lengkap",
  "Cloudflare所有邮件 · ${channel.name || channel.id}": "Semua Email Cloudflare · ${channel.name || channel.id}",
  "Cloudflare所有邮件 · ${channelName}": "Semua Email Cloudflare · ${channelName}",
  "Cloudflare所有邮件 · ${currentCloudflareGlobalChannelName || currentCloudflareGlobalChannelId}": "Semua Email Cloudflare · ${currentCloudflareGlobalChannelName || currentCloudflareGlobalChannelId}",
  "Cron 全量刷新": "Segarkan Penuh via Cron",
  "Cron 表达式": "Ekspresi Cron",
  "Cron 表达式不能为空": "Ekspresi Cron wajib diisi",
  "Cron 表达式无效: {str(e)}": "Ekspresi Cron tidak valid: {str(e)}",
  "Docker 在线更新": "Pembaruan Daring Docker",
  "Docker 更新": "Pembaruan Docker",
  "Docker 更新不可用": "Pembaruan Docker tidak tersedia",
  "Docker 更新任务已启动，正在等待结果": "Tugas pembaruan Docker dimulai, menunggu hasil",
  "Docker 更新启动失败": "Gagal memulai pembaruan Docker",
  "Docker 更新启动超时": "Waktu memulai pembaruan Docker habis",
  "Docker 更新已完成": "Pembaruan Docker selesai",
  "Docker 更新未完成": "Pembaruan Docker belum selesai",
  "Docker 更新状态获取失败": "Gagal memuat status pembaruan Docker",
  "Docker 更新状态获取超时": "Waktu memuat status pembaruan Docker habis",
  "DuckMail API Key（可选）": "API Key DuckMail (Opsional)",
  "DuckMail API 地址": "URL API DuckMail",
  "DuckMail Token 无效": "Token DuckMail tidak valid",
  "DuckMail Token 无效，请尝试重新创建邮箱": "Token DuckMail tidak valid, coba buat ulang email",
  "DuckMail Token 获取失败，请检查密码是否正确或 DuckMail 服务是否可用": "Gagal mengambil Token DuckMail, periksa sandi atau ketersediaan layanan DuckMail",
  "DuckMail 临时邮箱": "Email Sementara DuckMail",
  "DuckMail 临时邮箱创建成功": "Email sementara DuckMail berhasil dibuat",
  "DuckMail 临时邮箱设置": "Pengaturan Email Sementara DuckMail",
  "GPTMail 临时邮箱服务": "Layanan Email Sementara",
  "GPTMail 临时邮箱设置": "Pengaturan Email Sementara GPTMail",
  "Git 仓库地址": "URL Repositori Git",
  "Git 皮肤已安装": "Tema Git terpasang",
  "Git 皮肤已更新": "Tema Git diperbarui",
  "GitHub 仓库": "Repositori GitHub",
  "IMAP 密码 / 授权码": "Sandi / Kode Otorisasi IMAP",
  "IMAP 收件人候选搜索失败": "Pencarian kandidat penerima IMAP gagal",
  "IMAP 文件夹不存在或无权访问：${msg || '请检查邮箱服务端的实际文件夹名称'}": "Folder IMAP tidak ada atau akses ditolak: ${msg || 'Periksa nama folder sebenarnya di server email'}",
  "IMAP 服务器": "Server IMAP",
  "IMAP 端口": "Port IMAP",
  "IMAP 端口无效": "Port IMAP tidak valid",
  "IMAP 认证失败：${msg || '请检查邮箱密码或授权码'}": "Autentikasi IMAP gagal: ${msg || 'Periksa sandi email atau kode otorisasi'}",
  "IMAP 账号不支持加入 Outlook 自动化授权": "Akun IMAP tidak mendukung otorisasi otomatis Outlook",
  "IMAP 账号无需刷新 Token": "Akun IMAP tidak memerlukan penyegaran Token",
  "IMAP 连接失败：${msg || '请检查 IMAP 主机、端口和网络连通性'}": "Koneksi IMAP gagal: ${msg || 'Periksa host IMAP, port, dan koneksi jaringan'}",
  "IMAP 连接失败：无法连接到邮件服务器": "Koneksi IMAP gagal: tidak dapat terhubung ke server email",
  "IMAP授权": "Otorisasi IMAP",
  "IMAP（新服务器）": "IMAP (Server Baru)",
  "IMAP（旧服务器）": "IMAP (Server Lama)",
  "IP 不匹配": "IP tidak cocok",
  "Mail.Read + offline_access（只读）": "Mail.Read + offline_access (Baca Saja)",
  "Outlook Token 或 IMAP 授权": "Token Outlook atau Otorisasi IMAP",
  "Outlook 共享邮箱": "Birrulabs Mail · Berbagi",
  "Outlook 推荐使用 SMTP + STARTTLS（587）。": "Outlook disarankan menggunakan SMTP + STARTTLS (587).",
  "Outlook 支持两种格式并自动识别：邮箱----密码----client_id----refresh_token 或 邮箱----密码----refresh_token----client_id": "Outlook mendukung dua format dan mengenalinya otomatis: email----sandi----client_id----refresh_token atau email----sandi----refresh_token----client_id",
  "Outlook 支持两种格式并自动识别：邮箱----密码----client_id----refresh_token 或 邮箱----密码----refresh_token----client_id。": "Outlook mendukung dua format dan mengenalinya otomatis: email----sandi----client_id----refresh_token atau email----sandi----refresh_token----client_id.",
  "Outlook 邮件": "Birrulabs Mail",
  "Outlook 邮件管理": "Birrulabs Mail",
  "Outlook 邮箱": "Email Outlook",
  "Outlook邮箱授权": "Otorisasi Email Outlook",
  "QQ 邮箱通常使用 SMTP 授权码，默认 SSL 465。": "QQ Mail umumnya memakai kode otorisasi SMTP, bawaan SSL 465.",
  "QQ邮箱": "QQ Mail",
  "README 中的「启用界面 Docker 在线更新」": "\"Aktifkan Pembaruan Daring Docker di UI\" pada README",
  "RT 到期": "Masa Berlaku RT",
  "RT 天数配置必须是数字": "Konfigurasi hari RT harus berupa angka",
  "RT 提前刷新天数必须在 1-3650 天之间": "Hari penyegaran lebih awal RT harus antara 1–3650 hari",
  "RT 默认寿命必须在 1-3650 天之间": "Masa aktif bawaan RT harus antara 1–3650 hari",
  "Ref（可选）": "Ref (Opsional)",
  "SMTP 主机": "Host SMTP",
  "SMTP 密码": "Sandi SMTP",
  "SMTP 测试发送失败，请检查当前表单配置": "Pengiriman uji SMTP gagal, periksa konfigurasi formulir saat ini",
  "SMTP 测试消息已发送，请检查收件箱": "Pesan uji SMTP terkirim, periksa kotak masuk",
  "SMTP 用户名": "Nama Pengguna SMTP",
  "SMTP 端口": "Port SMTP",
  "SMTP 端口无效": "Port SMTP tidak valid",
  "SMTP 转发": "Penerusan SMTP",
  "SMTP 邮件": "Email SMTP",
  "SQLite 数据库大小：": "Ukuran Database SQLite:",
  "数据库大小：": "Ukuran Database:",
  "数据库大小": "Ukuran Database",
  "新增可选 PostgreSQL 数据库支持：服务端设置 OUTLOOKEMAIL_DATABASE_URL 连接串即可启用，首次启动自动建表；默认仍使用 SQLite，现有部署无需任何改动。详见 README「可选 PostgreSQL 数据库」。": "Menambahkan dukungan database PostgreSQL opsional melalui variabel OUTLOOKEMAIL_DATABASE_URL (bawaan tetap menggunakan SQLite tanpa perlu perubahan).",
  "TLS/SSL 连接失败：请检查邮件服务地址、端口和系统证书": "Koneksi TLS/SSL gagal: periksa alamat server email, port, dan sertifikat sistem",
  "Telegram Topic ID 必须是纯数字": "Topic ID Telegram harus berupa angka",
  "Telegram 代理": "Proksi Telegram",
  "Telegram 测试发送失败，请检查当前表单配置": "Pengiriman uji Telegram gagal, periksa konfigurasi formulir saat ini",
  "Telegram 测试消息已发送，请检查目标会话": "Pesan uji Telegram terkirim, periksa obrolan tujuan",
  "Telegram 转发": "Penerusan Telegram",
  "Token 刷新 EventSource 错误:": "Galat EventSource penyegaran Token:",
  "Token 刷新策略": "Strategi Penyegaran Token",
  "Token 刷新管理": "Kelola Penyegaran Token",
  "Token 刷新管理分页": "Halaman Kelola Penyegaran Token",
  "Token 已失效或权限不足：请重新授权登录或更换 refresh_token": "Token kedaluwarsa atau izin kurang: silakan otorisasi ulang atau ganti refresh_token",
  "Token 已更新": "Token diperbarui",
  "Token 未轮换": "Token tidak dirotasi",
  "Token刷新管理": "Kelola Penyegaran Token",
  "URL 格式类似：http://localhost:8080/?code=xxxxx&state=12345": "Format URL seperti: http://localhost:8080/?code=xxxxx&state=12345",
  "WebDAV 备份": "Cadangan WebDAV",
  "WebDAV 备份上传失败": "Gagal mengunggah cadangan WebDAV",
  "WebDAV 备份已上传": "Cadangan WebDAV terunggah",
  "WebDAV 备份未启用": "Cadangan WebDAV belum diaktifkan",
  "WebDAV 备份正在执行中": "pencadangan WebDAV sedang berjalan",
  "WebDAV 备份设置验证失败：登录密码错误": "Verifikasi pengaturan cadangan WebDAV gagal: sandi masuk salah",
  "WebDAV 测试失败": "Uji WebDAV gagal",
  "WebDAV 测试失败：{str(exc)}": "Uji WebDAV gagal: {str(exc)}",
  "WebDAV 测试成功": "Uji WebDAV berhasil",
  "WebDAV 测试成功，目录可写{cleanup_message}": "Uji WebDAV berhasil, direktori dapat ditulis{cleanup_message}",
  "WebDAV 目录 URL": "URL Direktori WebDAV",
  "WebDAV 目录 URL 必须是 http(s) 地址": "URL direktori WebDAV harus berupa alamat http(s)",
  "WebDAV 目录 URL 必须是有效的 http(s) 地址": "URL direktori WebDAV harus berupa alamat http(s) yang valid",
  "WebDAV 目录 URL 无效": "URL direktori WebDAV tidak valid",
  "Webhook 地址": "URL Webhook",
  "Windows 升级状态获取失败": "Gagal memuat status pembaruan Windows",
  "Windows 升级状态获取超时": "Waktu memuat status pembaruan Windows habis",
  "Windows 在线升级不可用": "Pembaruan daring Windows tidak tersedia",
  "Windows 在线升级启动失败": "Gagal memulai pembaruan daring Windows",
  "Windows 在线升级启动超时": "Waktu memulai pembaruan daring Windows habis",
  "Windows 在线升级失败": "Pembaruan daring Windows gagal",
  "Windows 在线升级已开始": "Pembaruan daring Windows dimulai",
  "Windows 更新下载进度": "Progres Unduhan Pembaruan Windows",
  "Windows 桌面版与启用后的 Docker 部署支持在线更新，其他部署方式请参考": "Versi desktop Windows dan Docker yang diaktifkan mendukung pembaruan daring; untuk metode lain lihat",
  "Worker Domain 未配置": "Worker Domain belum dikonfigurasi",
  "Worker 域名": "Domain Worker",
  "Worker 域名、邮箱域名列表和管理员密码": "Domain Worker, daftar domain email, dan sandi admin",
  "Worker 默认": "Bawaan Worker",
  "Yahoo 默认 SSL 465。": "Yahoo bawaan SSL 465.",
  "[已拦截远程图片] ${blockedImageUrl}": "[Gambar Jarak Jauh Diblokir] ${blockedImageUrl}",
  "[详情]": "[Detail]",
  "account_format 无效，支持 client_id_refresh_token 或 refresh_token_client_id": "account_format tidak valid, mendukung client_id_refresh_token atau refresh_token_client_id",
  "account_id 不能为空": "account_id wajib diisi",
  "account_id 参数无效": "Parameter account_id tidak valid",
  "account_id 无效": "account_id tidak valid",
  "account_ids 必须为账号 ID 列表": "account_ids harus berupa daftar ID akun",
  "accounts 不能为空": "accounts wajib diisi",
  "address 参数无效": "Parameter address tidak valid",
  "allow_actions 参数无效": "Parameter allow_actions tidak valid",
  "croniter 库未安装，请运行: pip install croniter": "Pustaka croniter belum terpasang, jalankan: pip install croniter",
  "data-account-sort-name=\"true\" tabindex=\"0\" role=\"button\"\n                aria-label=\"${escapeHtml(account.email)}，长按拖动排序，也可按上下方向键调整\"\n                aria-disabled=\"${accountSortSaving}\" aria-describedby=\"accountManualSortHelp\"\n                onpointerdown=\"startAccountDrag(event, ${Number(account.id)})\"\n                onkeydown=\"handleAccountSortKey(event, ${Number(account.id)})\"\n                oncontextmenu=\"event.preventDefault()\"": "data-account-sort-name=\"true\" tabindex=\"0\" role=\"button\"\n                aria-label=\"${escapeHtml(account.email)}, tekan lama dan seret untuk mengurutkan, atau gunakan tombol panah atas/bawah\"\n                aria-disabled=\"${accountSortSaving}\" aria-describedby=\"accountManualSortHelp\"\n                onpointerdown=\"startAccountDrag(event, ${Number(account.id)})\"\n                onkeydown=\"handleAccountSortKey(event, ${Number(account.id)})\"\n                oncontextmenu=\"event.preventDefault()\"",
  "dk_ 前缀的 API Key": "API Key berawalan dk_",
  "group_id 无效": "group_id tidak valid",
  "http://host:port、socks5://host:port 或 direct": "http://host:port, socks5://host:port, atau direct",
  "iCloud Web / 隐藏地址": "iCloud Web / Alamat Tersembunyi",
  "iCloud 托管别名（只读，请前往 iCloud 管理）：${[...managedAliases].join('、')}": "Alias terkelola iCloud (baca saja, buka Kelola iCloud): ${[...managedAliases].join('、')}",
  "iCloud 操作失败": "Operasi iCloud gagal",
  "iCloud 管理": "Kelola iCloud",
  "iCloud（App 专用密码）": "iCloud (Sandi Khusus Aplikasi)",
  "socks5://host:port、http://host:port 或 direct": "socks5://host:port, http://host:port, atau direct",
  "socks5://user:pass@host:port 或 http://host:port": "socks5://user:pass@host:port atau http://host:port",
  "user@example.com（无需导入）": "user@example.com (tanpa impor)",
  "{mode_label} refresh_token 验证失败": "Verifikasi refresh_token {mode_label} gagal",
  "⏳ 创建中...": "⏳ Membuat...",
  "⏳ 预览中...": "⏳ Mempratinjau...",
  "① 当前页：Outlook邮箱授权": "① Halaman Ini: Otorisasi Email Outlook",
  "② 批量导入邮箱": "② Impor Massal Email",
  "③ 🔑 授权并保存 Outlook 账号": "③ 🔑 Otorisasi & Simpan Akun Outlook",
  "④ 重新授权并刷新": "④ Otorisasi Ulang & Segarkan",
  "⚙️ 系统设置": "⚙️ Pengaturan Sistem",
  "⚠️ 刷新失败": "⚠️ Gagal Segarkan",
  "⚠️ 垃圾邮件": "⚠️ Spam",
  "⚠️ 警告：启用信任模式将直接显示邮件原始内容，不进行任何安全过滤。\n\n这可能包含恶意脚本或不安全的内容。您确定要继续吗？": "⚠️ Peringatan: Mengaktifkan mode tepercaya akan menampilkan isi asli email tanpa penyaringan keamanan apa pun.\n\nEmail mungkin berisi skrip berbahaya atau konten tidak aman. Yakin ingin melanjutkan?",
  "✅ ${eventData.message || '导入完成'}": "✅ ${eventData.message || 'Impor selesai'}",
  "✅ Refresh Token 获取成功！": "✅ Refresh Token berhasil diambil!",
  "✅ 保存预览": "✅ Pratinjau Penyimpanan",
  "✍️ 自定义": "✍️ Kustom",
  "✓ 表达式有效": "✓ Ekspresi valid",
  "✗ WebDAV 测试失败: ${error.message}": "✗ Uji WebDAV gagal: ${error.message}",
  "✗ 手动上传失败: ${error.message}": "✗ Unggah manual gagal: ${error.message}",
  "✗ 验证失败: ${error.message}": "✗ Verifikasi gagal: ${error.message}",
  "❌ ${eventData.error || '导入失败'}": "❌ ${eventData.error || 'Gagal mengimpor'}",
  "❌ 获取邮件失败": "❌ Gagal Mengambil Email",
  "❌ 错误详情": "❌ Detail Galat",
  "。": ".",
  "。适合手动给一个新号授权入库。": ". Cocok untuk mengotorisasi dan menyimpan satu akun baru secara manual.",
  "【用户错误信息】\n${userMessage}\n\n【错误详情】\nCode: ${code}\nType: ${type}\nStatus: ${status}\nTrace ID: ${traceId}\n\n【技术堆栈/细节】\n${details}": "[Pesan Galat]\n${userMessage}\n\n[Detail Galat]\nCode: ${code}\nType: ${type}\nStatus: ${status}\nTrace ID: ${traceId}\n\n[Stack Teknis / Rincian]\n${details}",
  "一行一个用户名（留空则按数量随机生成）": "Satu nama pengguna per baris (kosongkan untuk acak sesuai jumlah)",
  "三项都留空时不保存账号级代理，继续使用所属分组代理。": "Jika ketiganya dikosongkan, proksi tingkat akun tidak disimpan dan tetap memakai proksi grup.",
  "上一页": "Sebelumnya",
  "上传": "Unggah",
  "上传中...": "Mengunggah...",
  "上传包含 skin.json 和 CSS 入口文件的 zip 皮肤包。": "Unggah paket zip tema yang berisi skin.json dan berkas CSS utama.",
  "上传皮肤包": "Unggah Paket Tema",
  "上传账号不存在": "Akun unggahan tidak ditemukan",
  "上次执行：${formatAbsoluteDateTime(settings.webdav_backup_last_run_at)}，状态：${statusText}": "Eksekusi terakhir: ${formatAbsoluteDateTime(settings.webdav_backup_last_run_at)}, status: ${statusText}",
  "上移": "Naik",
  "下一页": "Berikutnya",
  "下次执行: ${nextRun}": "Eksekusi berikutnya: ${nextRun}",
  "下次执行：${formatAbsoluteDateTime(settings.webdav_backup_next_run)}（${settings.app_timezone || getAppTimeZone()}）": "Eksekusi berikutnya: ${formatAbsoluteDateTime(settings.webdav_backup_next_run)} (${settings.app_timezone || getAppTimeZone()})",
  "下移": "Turun",
  "下载": "Unduh",
  "下载 .eml": "Unduh .eml",
  "下载中...": "Mengunduh...",
  "下载更新并重启应用": "Unduh Pembaruan & Mulai Ulang",
  "不加载远程图片": "Blokir Gambar Jarak Jauh",
  "不加载邮件中的远程图片": "Jangan muat gambar jarak jauh dalam email",
  "不发送通知": "Jangan kirim notifikasi",
  "不可在线更新": "Tidak dapat diperbarui daring",
  "不可用": "Tidak Tersedia",
  "不支持的请求方法": "Metode permintaan tidak didukung",
  "不绑定，独立管理": "Tanpa ikatan, kelola mandiri",
  "不能移动到系统分组": "Tidak dapat dipindahkan ke grup sistem",
  "不选择任何分组时，项目范围为全部邮箱。范围会包含所选分组及其所有子分组中的邮箱。": "Jika tidak memilih grup, cakupan proyek adalah semua email. Cakupan mencakup grup terpilih beserta seluruh subgrupnya.",
  "不限": "Tanpa batas",
  "不限量": "Tak terbatas",
  "且 Token 失效的 Outlook 账号：重新授权并更新该账号，随后自动做一次刷新验证。不会新建账号。": "untuk akun Outlook yang Token-nya kedaluwarsa: mengotorisasi ulang dan memperbarui akun tersebut, lalu memverifikasi penyegaran secara otomatis tanpa membuat akun baru.",
  "中国大陆": "Tiongkok Daratan",
  "串行": "Serial",
  "临时邮箱": "Email Sementara",
  "临时邮箱 ⚡": "Email Sementara",
  "临时邮箱不支持加入自动授权": "Email sementara tidak mendukung otorisasi otomatis",
  "临时邮箱不支持移动分组": "Email sementara tidak dapat dipindah grup",
  "临时邮箱不支持账号代理设置": "Email sementara tidak mendukung pengaturan proksi akun",
  "临时邮箱分组不能删除": "Grup email sementara tidak dapat dihapus",
  "临时邮箱创建成功": "Email sementara berhasil dibuat",
  "临时邮箱单封删信功能已暂时关闭": "Fitur hapus pesan satuan pada email sementara sedang dinonaktifkan",
  "临时邮箱固定在最前，其他分组从第 1 位开始排序。": "Email sementara selalu di urutan paling atas; grup lain diurutkan mulai posisi ke-1.",
  "临时邮箱已删除": "Email sementara dihapus",
  "临时邮箱已生成: ${data.email}": "Email sementara dibuat: ${data.email}",
  "临时邮箱暂不支持选中导出": "Email sementara belum mendukung ekspor pilihan",
  "临时邮箱清空功能已暂时关闭": "Fitur kosongkan email sementara sedang dinonaktifkan",
  "临时邮箱类型": "Jenis Email Sementara",
  "为当前 Outlook 账号重新获取授权，保存后会自动执行一次 Token 刷新验证。": "Ambil ulang otorisasi untuk akun Outlook saat ini; setelah disimpan sistem otomatis memverifikasi penyegaran Token.",
  "为空时继承分组代理": "Kosongkan untuk mewarisi proksi grup",
  "主代理，可选。该分组下 Outlook 的 Graph/Token 请求优先走这里。支持": "Proksi utama (opsional). Permintaan Graph/Token Outlook di grup ini diprioritaskan lewat sini. Mendukung",
  "主号已保存。管理连接与收信状态分别维护。": "Akun utama disimpan. Koneksi manajemen dan status penerimaan dikelola terpisah.",
  "主题": "Subjek",
  "主题不能包含换行符": "Subjek tidak boleh mengandung baris baru",
  "主题和正文不能同时为空": "Subjek dan isi pesan tidak boleh sama-sama kosong",
  "主题或完整正文包含任一关键词即匹配，不区分大小写。仅使用当前生效规则的条件。": "Cocok bila subjek atau isi memuat salah satu kata kunci (tidak peka huruf besar/kecil). Hanya memakai syarat aturan yang berlaku.",
  "人工登录 / 接管": "Masuk Manual / Ambil Alih",
  "仅 Docker 版本支持在线更新，请参考": "Hanya versi Docker yang mendukung pembaruan daring, lihat",
  "仅会启用下列一种模式。": "Hanya satu mode di bawah ini yang akan diaktifkan.",
  "仅保存勾选的字段；未勾选字段各自保留原值。勾选条件后留空表示清除，关闭通知的规则不使用邮件条件。": "Hanya menyimpan kolom yang dicentang; kolom lain tetap memakai nilai semula. Mengosongkan syarat yang dicentang berarti menghapusnya; aturan dengan notifikasi mati mengabaikan syarat email.",
  "仅小写字母、数字、": "Hanya huruf kecil, angka, ",
  "仅当主代理连接失败时尝试。填写": "Dicoba hanya jika proksi utama gagal terhubung. Isi",
  "仅支持 {expected_field_count} 段 Cron": "Hanya mendukung Cron {expected_field_count} kolom",
  "仅支持基础纯文本邮件。": "Hanya mendukung email teks biasa.",
  "仅旧周期模式使用：每日检查是否已达到此全量刷新间隔；到期模式不会读取此值。": "Khusus mode berkala lama: memeriksa setiap hari apakah interval segarkan penuh tercapai; mode masa berlaku tidak memakai nilai ini.",
  "仅最新 N 封": "Hanya N Terbaru",
  "仅查看": "Lihat Saja",
  "今天": "Hari ini",
  "今天 ${hours}:${minutes}": "Hari ini ${hours}:${minutes}",
  "从未刷新": "Belum Pernah Disegarkan",
  "代理": "Proksi",
  "代理 (${checked.length})": "Proksi (${checked.length})",
  "代理 (${selectedIds.length})": "Proksi (${selectedIds.length})",
  "代理地址（可选）": "Alamat Proksi (Opsional)",
  "代理设置": "Pengaturan Proksi",
  "代理连接失败：无法连接到代理服务器，请检查代理地址是否正确以及代理是否在运行": "Koneksi proksi gagal: tidak dapat terhubung ke server proksi, periksa alamat dan status proksi",
  "代理连接失败：请检查代理地址、端口、认证信息和回退代理设置": "Koneksi proksi gagal: periksa alamat, port, autentikasi, dan pengaturan proksi cadangan",
  "令牌获取失败：${msg}": "Gagal mengambil token: ${msg}",
  "以当前 Outlook 账号写邮件": "Tulis email dengan akun Outlook saat ini",
  "任务启动失败": "Gagal memulai tugas",
  "任务完成": "Tugas selesai",
  "任务已停止": "Tugas dihentikan",
  "任务已停止：已处理 ${data.processed_count || (successCount + failedCount)} / ${totalCount}": "Tugas dihentikan: diproses ${data.processed_count || (successCount + failedCount)} / ${totalCount}",
  "任务已完成：${successCount + failedCount} / ${totalCount}": "Tugas selesai: ${successCount + failedCount} / ${totalCount}",
  "任务开始": "Tugas dimulai",
  "任务执行失败": "Eksekusi tugas gagal",
  "任务日志": "Log Tugas",
  "任务更新": "Pembaruan Tugas",
  "任务未启动": "Tugas belum dimulai",
  "任务运行中：${Math.max(0, Number(data.current || 0) - 1)} / ${Math.max(totalCount, Number(data.total || 0))}": "Tugas berjalan: ${Math.max(0, Number(data.current || 0) - 1)} / ${Math.max(totalCount, Number(data.total || 0))}",
  "任务运行中：${processedCount} / ${totalCount}，等待 ${waitSeconds} 秒": "Tugas berjalan: ${processedCount} / ${totalCount}, menunggu ${waitSeconds} detik",
  "任务运行中：${successCount + failedCount} / ${Math.max(totalCount, Number(data.total || 0))}": "Tugas berjalan: ${successCount + failedCount} / ${Math.max(totalCount, Number(data.total || 0))}",
  "任务运行中：0 / ${totalCount}": "Tugas berjalan: 0 / ${totalCount}",
  "企业微信": "WeCom",
  "企业微信机器人转发": "Penerusan Bot WeCom",
  "企业微信测试发送失败，请检查当前表单配置": "Pengiriman uji WeCom gagal, periksa konfigurasi formulir saat ini",
  "企业微信测试消息已发送，请检查群机器人所在会话": "Pesan uji WeCom terkirim, periksa obrolan grup bot",
  "企微": "WeCom",
  "会话失效": "Sesi Kedaluwarsa",
  "会话失效后自动重登（默认关闭）": "Masuk ulang otomatis saat sesi kedaluwarsa (bawaan nonaktif)",
  "估算占用空间：": "Perkiraan Ruang Terpakai:",
  "使用 Bot Token 与 Chat ID，把新邮件摘要推送到指定 TG 会话。": "Gunakan Bot Token dan Chat ID untuk mengirim ringkasan email baru ke obrolan Telegram tujuan.",
  "使用 SSL": "Gunakan SSL",
  "使用 STARTTLS": "Gunakan STARTTLS",
  "使用 TLS / STARTTLS": "Gunakan TLS / STARTTLS",
  "使用关键词安全校验时，可在飞书机器人中配置“邮件转发”；测试和正式通知都包含该词。": "Saat memakai verifikasi kata kunci di bot Feishu, atur kata kunci \"邮件转发\"; pesan uji maupun notifikasi resmi memuat kata tersebut.",
  "使用别名邮箱入池": "Gunakan Email Alias ke Pool",
  "例如 my-project": "Mis. my-project",
  "例如：工作飞书群": "Mis.: Grup Feishu Kerja",
  "保存": "Simpan",
  "保存 Cloudflare 渠道失败": "Gagal menyimpan kanal Cloudflare",
  "保存中...": "Menyimpan...",
  "保存主号": "Simpan Akun Utama",
  "保存修改": "Simpan Perubahan",
  "保存分组失败": "Gagal menyimpan grup",
  "保存到账户备注": "Simpan ke catatan akun",
  "保存刷新策略": "Simpan Strategi Penyegaran",
  "保存刷新策略失败": "Gagal menyimpan strategi penyegaran",
  "保存刷新策略失败：{str(exc)}": "Gagal menyimpan strategi penyegaran: {str(exc)}",
  "保存失败": "Gagal menyimpan",
  "保存排序失败，请稍后重试": "Gagal menyimpan urutan, coba lagi nanti",
  "保存方式: 新增正式账号": "Mode Simpan: Tambah Akun Baru",
  "保存方式: 更新已有正式账号": "Mode Simpan: Perbarui Akun yang Ada",
  "保存渠道": "Simpan Kanal",
  "保存自定义排序失败": "Gagal menyimpan urutan kustom",
  "保存自定义排序失败，请刷新确认后重试": "Gagal menyimpan urutan kustom, muat ulang lalu coba lagi",
  "保存设置": "Simpan Pengaturan",
  "保存设置失败": "Gagal menyimpan pengaturan",
  "保存账号前请先填写邮箱账号和密码": "Isi akun email dan sandi terlebih dahulu sebelum menyimpan",
  "保存账号前请选择目标分组": "Pilih grup tujuan sebelum menyimpan akun",
  "保存账号失败": "Gagal menyimpan akun",
  "保存运行设置": "Simpan Pengaturan Runtime",
  "保留手动刷新能力，不运行 Token 定时刷新任务。": "Tetap izinkan penyegaran manual tanpa menjalankan tugas penyegaran Token terjadwal.",
  "信任此邮件": "Percayai Email Ini",
  "修复邮件正文下方出现大段空白：正文高度不再随每次调整累加。": "Perbaikan ruang kosong berlebih di bawah isi email: tinggi isi tidak lagi bertambah berulang.",
  "修改": "Ubah",
  "修改 WebDAV 备份设置时输入登录密码": "Masukkan sandi masuk saat mengubah pengaturan cadangan WebDAV",
  "修改 WebDAV 备份设置需要输入登录密码": "Mengubah pengaturan cadangan WebDAV memerlukan sandi masuk",
  "修改 WebDAV 备份设置需要验证登录密码": "Mengubah pengaturan cadangan WebDAV memerlukan verifikasi sandi masuk",
  "修改关键词": "Ubah Kata Kunci",
  "修改发件人": "Ubah Pengirim",
  "修改备份设置或手动上传真实备份时需要验证登录密码；测试 WebDAV 不需要。": "Mengubah pengaturan cadangan atau mengunggah cadangan asli memerlukan verifikasi sandi masuk; uji WebDAV tidak memerlukannya.",
  "修改失败": "Gagal mengubah",
  "修改失败:": "Gagal mengubah:",
  "修改密码时必填": "Wajib diisi saat mengubah sandi",
  "修改成功": "Berhasil diubah",
  "修改登录密码时必须验证当前密码。": "Wajib memverifikasi sandi saat ini ketika mengubah sandi masuk.",
  "修改登录密码需要输入当前密码": "Mengubah sandi masuk memerlukan sandi saat ini",
  "修改登录密码需要验证当前密码": "Mengubah sandi masuk memerlukan verifikasi sandi saat ini",
  "修改通知方式、渠道或邮件条件，邮件来源保持不变。": "Ubah metode notifikasi, kanal, atau syarat email; sumber email tetap sama.",
  "修改通知方式与渠道": "Ubah Metode & Kanal Notifikasi",
  "值越小越靠前，填 0 表示不参与自定义排序。": "Nilai lebih kecil tampil lebih awal; isi 0 untuk tidak memakai urutan kustom.",
  "停止中...": "Menghentikan...",
  "停止任务": "Hentikan Tugas",
  "停止任务失败": "Gagal menghentikan tugas",
  "停止请求失败": "Permintaan penghentian gagal",
  "停止请求异常": "Kesalahan permintaan penghentian",
  "停用": "Nonaktifkan",
  "停用失败": "Gagal menonaktifkan",
  "停用成功": "Berhasil dinonaktifkan",
  "停用自动刷新": "Nonaktifkan Penyegaran Otomatis",
  "停用账号": "Nonaktifkan Akun",
  "停用账号失败": "Gagal menonaktifkan akun",
  "停用项目失败": "Gagal menonaktifkan proyek",
  "停用项目失败，请稍后重试": "Gagal menonaktifkan proyek, coba lagi nanti",
  "允许操作": "Izinkan Aksi",
  "允许访客操作": "Izinkan Aksi Pengunjung",
  "允许访客操作邮箱": "Izinkan pengunjung melakukan aksi pada email",
  "先新增 Apple 主号，再人工登录并同步隐藏地址。收信账号可稍后绑定。": "Tambahkan akun utama Apple lebih dulu, lalu masuk manual dan sinkronkan alamat tersembunyi. Akun penerima dapat ditautkan nanti.",
  "入口：编辑账号弹窗「重新授权并刷新」，或刷新失败提示中的同名按钮": "Akses: tombol \"Otorisasi Ulang & Segarkan\" di dialog Edit Akun atau pada pesan gagal penyegaran",
  "入口：邮箱列表面板顶部「+」按钮（导入邮箱账号）": "Akses: tombol \"+\" di bagian atas panel daftar email (Impor Akun Email)",
  "入口：邮箱列表面板顶部「链接」图标按钮": "Akses: tombol ikon kunci/tautan di bagian atas panel daftar email",
  "入口：顶部导航「Outlook 邮箱」图标 / 移动端「Outlook 邮箱」按钮": "Akses: ikon \"Email Outlook\" di bilah navigasi atas / tombol \"Email Outlook\" di seluler",
  "入队中...": "Memasukkan ke antrean...",
  "全屏查看": "Layar Penuh",
  "全选": "Pilih Semua",
  "全选${scopeLabel}": "Pilih Semua ${scopeLabel}",
  "全选当前列表": "Pilih Semua di Daftar Ini",
  "全选当前筛选结果": "Pilih Semua Hasil Filter",
  "全选当前页": "Pilih Semua Halaman Ini",
  "全选筛选结果": "Pilih Semua Hasil Filter",
  "全部": "Semua",
  "全部下载": "Unduh Semua",
  "全部方式": "Semua Metode",
  "全部来源": "Semua Sumber",
  "全部标签": "Semua Label",
  "全部渠道": "Semua Kanal",
  "全部邮件": "Semua Email",
  "全部邮件为空": "Semua Email kosong",
  "全部附件下载失败": "Gagal mengunduh semua lampiran",
  "全量刷新": "Segarkan Penuh",
  "公开仓库根目录需要包含 skin.json。": "Direktori utama repositori publik harus memuat skin.json.",
  "共 ${uploadAccountsState.total} 条": "Total ${uploadAccountsState.total} entri",
  "共 0 条": "Total 0 entri",
  "共 0 项": "Total 0 item",
  "共享链接": "Tautan Berbagi",
  "关键词：${escapeHtml(policy.keywords || '不限')}": "Kata kunci: ${escapeHtml(policy.keywords || 'Tanpa batas')}",
  "关闭": "Tutup",
  "关闭 Token 刷新 EventSource 失败:": "Gagal menutup EventSource penyegaran Token:",
  "关闭写邮件": "Tutup Tulis Email",
  "关闭后未知锚点账号不会自动刷新；系统不会用普通刷新时间推测 RT 签发时间。": "Jika dimatikan, akun dengan waktu kedaluwarsa tak diketahui tidak disegarkan otomatis; sistem tidak menebak waktu terbit RT dari waktu penyegaran biasa.",
  "关闭后，不再展示分组 ID 徽标。": "Jika dimatikan, lencana ID grup tidak ditampilkan.",
  "关闭后，不在邮箱列表左下角显示创建时间。": "Jika dimatikan, waktu pembuatan tidak ditampilkan di kiri bawah daftar email.",
  "关闭后，不在邮箱列表底部显示自定义排序值。": "Jika dimatikan, nilai urutan kustom tidak ditampilkan di bawah daftar email.",
  "关闭操作": "Nonaktifkan Aksi",
  "关闭旧刷新策略失败": "Gagal menonaktifkan strategi penyegaran lama",
  "关闭普通邮箱本地保留": "Matikan Penyimpanan Lokal Email Reguler",
  "关闭普通邮箱本地保留将清理已保存的普通邮箱本地缓存数据。此操作不可恢复，是否继续？": "Mematikan penyimpanan lokal email reguler akan menghapus cache email lokal yang tersimpan. Tindakan ini tidak dapat dibatalkan, lanjutkan?",
  "关闭超时 EventSource 失败:": "Gagal menutup EventSource yang habis waktu:",
  "关闭通知": "Matikan Notifikasi",
  "具体普通邮箱": "Email Reguler Tertentu",
  "内容为空，无法复制": "Konten kosong, tidak dapat disalin",
  "内容已复制": "Konten disalin",
  "内置": "Bawaan",
  "内联": "Inline",
  "写邮件": "Tulis Email",
  "准备升级": "Menyiapkan Pembaruan",
  "凭据留空保留已保存值。测试使用当前输入，保存不会自动发送消息。": "Kosongkan kredensial untuk mempertahankan nilai tersimpan. Pengujian memakai input saat ini; menyimpan tidak otomatis mengirim pesan.",
  "分享已删除": "Tautan berbagi dihapus",
  "分享已取消": "Berbagi dibatalkan",
  "分享时长无效": "Durasi berbagi tidak valid",
  "分享管理": "Kelola Berbagi",
  "分享记录不存在": "Data berbagi tidak ditemukan",
  "分享邮箱": "Bagikan Email",
  "分享链接": "Tautan Berbagi",
  "分享链接不可用": "Tautan berbagi tidak tersedia",
  "分享链接仅支持访问: {allowed}": "Tautan berbagi hanya mendukung akses ke: {allowed}",
  "分享链接公网地址须为不含路径的 http(s) 域名地址": "Alamat publik tautan berbagi harus berupa domain http(s) tanpa path",
  "分享链接公网地址（可选）": "Domain Publik Tautan Berbagi (Opsional)",
  "分享链接和访问码已复制": "Tautan berbagi dan kode akses disalin",
  "分享链接已创建": "Tautan berbagi dibuat",
  "分享链接已复制": "Tautan berbagi disalin",
  "分享链接无权访问该邮箱": "Tautan berbagi tidak berhak mengakses email ini",
  "分享链接：${url}\n访问码：${accessCode}": "Tautan Berbagi: ${url}\nKode Akses: ${accessCode}",
  "分组": "Grup",
  "分组 / 标签 / 账号代理会在": "Grup / Label / Proksi Akun akan ditulis saat",
  "分组 {group_id} 不存在": "Grup {group_id} tidak ditemukan",
  "分组不存在": "Grup tidak ditemukan",
  "分组创建成功": "Grup berhasil dibuat",
  "分组参数无效": "Parameter grup tidak valid",
  "分组名称": "Nama Grup",
  "分组名称不能为空": "Nama grup wajib diisi",
  "分组名称已存在": "Nama grup sudah ada",
  "分组尚未加载；留空则项目范围为全部邮箱。": "Grup belum dimuat; kosongkan untuk mencakup semua email.",
  "分组已删除，邮箱已移至默认分组": "Grup dihapus, email dipindahkan ke Grup Bawaan",
  "分组已移动": "Grup dipindahkan",
  "分组排序参数无效": "Parameter urutan grup tidak valid",
  "分组排序失败": "Gagal mengurutkan grup",
  "分组排序已更新": "Urutan grup diperbarui",
  "分组描述": "Deskripsi Grup",
  "分组更新成功": "Grup berhasil diperbarui",
  "分组颜色": "Warna Grup",
  "切换主题": "Ganti Tema",
  "切换分组描述展示": "Tampilkan/Sembunyikan Deskripsi Grup",
  "切换极简展示": "Tampilan Ringkas",
  "切换详细展示": "Tampilan Rinci",
  "刚刚": "Baru saja",
  "创建 Cloudflare 临时邮箱失败": "Gagal membuat email sementara Cloudflare",
  "创建分享": "Buat Tautan Berbagi",
  "创建分享失败": "Gagal membuat tautan berbagi",
  "创建分享失败:": "Gagal membuat tautan berbagi:",
  "创建失败": "Gagal membuat",
  "创建成功": "Berhasil dibuat",
  "创建授权任务失败:": "Gagal membuat tugas otorisasi:",
  "创建时间": "Waktu Dibuat",
  "创建标签失败": "Gagal membuat label",
  "创建渠道": "Buat Kanal",
  "创建邮箱": "Buat Email",
  "创建项目": "Buat Proyek",
  "创建项目失败": "Gagal membuat proyek",
  "创建项目失败，请稍后重试": "Gagal membuat proyek, coba lagi nanti",
  "删除": "Hapus",
  "删除 ${ids.length} 条规则": "Hapus ${ids.length} Aturan",
  "删除 (${checked.length})": "Hapus (${checked.length})",
  "删除 (${selectedIds.length})": "Hapus (${selectedIds.length})",
  "删除 Cloudflare 渠道失败": "Gagal menghapus kanal Cloudflare",
  "删除上传账号": "Hapus Akun Unggahan",
  "删除中...": "Menghapus...",
  "删除临时邮箱": "Hapus Email Sementara",
  "删除临时邮箱失败": "Gagal menghapus email sementara",
  "删除分享": "Hapus Berbagi",
  "删除分享失败": "Gagal menghapus berbagi",
  "删除分享失败:": "Gagal menghapus berbagi:",
  "删除分组": "Hapus Grup",
  "删除分组失败": "Gagal menghapus grup",
  "删除失败": "Gagal menghapus",
  "删除失败:": "Gagal menghapus:",
  "删除失败: {str(e)}": "Gagal menghapus: {str(e)}",
  "删除已选账号": "Hapus Akun Terpilih",
  "删除成功": "Berhasil dihapus",
  "删除本地主号": "Hapus Akun Utama Lokal",
  "删除标签": "Hapus Label",
  "删除标签失败": "Gagal menghapus label",
  "删除此通知渠道？仍有关联或未完成投递时无法删除。": "Hapus kanal notifikasi ini? Kanal tidak dapat dihapus selama masih tertaut atau memiliki pengiriman tertunda.",
  "删除渠道": "Hapus Kanal",
  "删除皮肤": "Hapus Tema",
  "删除皮肤失败": "Gagal menghapus tema",
  "删除账号": "Hapus Akun",
  "删除账号失败": "Gagal menghapus akun",
  "删除转发规则": "Hapus Aturan Penerusan",
  "删除通知渠道": "Hapus Kanal Notifikasi",
  "删除邮件": "Hapus Email",
  "删除邮箱": "Hapus Email",
  "删除项目": "Hapus Proyek",
  "删除项目失败": "Gagal menghapus proyek",
  "删除项目失败，请稍后重试": "Gagal menghapus proyek, coba lagi nanti",
  "别名: ${escapeHtml(aliasText)}${suffix}": "Alias: ${escapeHtml(aliasText)}${suffix}",
  "别名邮箱": "Email Alias",
  "到期时间未知": "Waktu Kedaluwarsa Tak Diketahui",
  "到期策略参数": "Parameter Strategi Masa Berlaku",
  "刷新": "Segarkan",
  "刷新 Token": "Segarkan Token",
  "刷新 Token${refreshableChecked.length !== checked.length ? ` (${refreshableChecked.length})` : ''}": "Segarkan Token${refreshableChecked.length !== checked.length ? ` (${refreshableChecked.length})` : ''}",
  "刷新中": "Menyegarkan",
  "刷新中...": "Menyegarkan...",
  "刷新临时邮箱列表": "Segarkan Daftar Email Sementara",
  "刷新任务不存在或已过期": "Tugas penyegaran tidak ditemukan atau sudah kedaluwarsa",
  "刷新分组列表": "Segarkan Daftar Grup",
  "刷新列表": "Segarkan Daftar",
  "刷新周期必须在 1-90 天之间": "Periode penyegaran harus antara 1–90 hari",
  "刷新失败": "Gagal Segarkan",
  "刷新已选": "Segarkan Pilihan",
  "刷新已选 (${selectedIds.length})": "Segarkan Pilihan (${selectedIds.length})",
  "刷新已选 Token": "Segarkan Token Terpilih",
  "刷新成功（轮换结果未记录）": "Penyegaran berhasil (status rotasi tidak tercatat)",
  "刷新成功，Token 已更新": "Penyegaran berhasil, Token diperbarui",
  "刷新本地状态": "Segarkan Status Lokal",
  "刷新模式必须是 expiry、legacy 或 disabled": "Mode penyegaran harus expiry, legacy, atau disabled",
  "刷新策略": "Strategi Penyegaran",
  "刷新策略已保存": "Strategi penyegaran disimpan",
  "刷新策略已保存并立即生效。": "Strategi penyegaran disimpan dan langsung berlaku.",
  "刷新策略设置必须为对象": "Pengaturan strategi penyegaran harus berupa objek",
  "刷新统计": "Statistik Penyegaran",
  "刷新请求失败": "Permintaan penyegaran gagal",
  "刷新账号列表": "Segarkan Daftar Akun",
  "刷新邮件列表": "Segarkan Daftar Email",
  "刷新邮箱列表": "Segarkan Daftar Email",
  "刷新间隔必须在 0-60 秒之间": "Jeda penyegaran harus antara 0–60 detik",
  "前往 GitHub": "Buka GitHub",
  "前往下载": "Buka Unduhan",
  "前往更新": "Buka Pembaruan",
  "加入自动授权": "Masuk Otorisasi Otomatis",
  "加入自动授权${autoAuthChecked.length !== checked.length ? ` (${autoAuthChecked.length})` : ''}": "Masuk Otorisasi Otomatis${autoAuthChecked.length !== checked.length ? ` (${autoAuthChecked.length})` : ''}",
  "加入自动授权失败": "Gagal memasukkan ke otorisasi otomatis",
  "加入自动授权失败:": "Gagal memasukkan ke otorisasi otomatis:",
  "加载 Cloudflare所有邮件失败": "Gagal memuat semua email Cloudflare",
  "加载 Outlook 上传账号失败": "Gagal memuat akun unggahan Outlook",
  "加载 Outlook 上传账号失败:": "Gagal memuat akun unggahan Outlook:",
  "加载 Token 刷新状态失败": "Gagal memuat status penyegaran Token",
  "加载中...": "Memuat...",
  "加载临时邮件失败": "Gagal memuat email sementara",
  "加载分享记录失败": "Gagal memuat data berbagi",
  "加载分享记录失败:": "Gagal memuat data berbagi:",
  "加载分组信息失败": "Gagal memuat info grup",
  "加载分组失败": "Gagal memuat grup",
  "加载刷新统计失败:": "Gagal memuat statistik penyegaran:",
  "加载原始邮件失败": "Gagal memuat email mentah",
  "加载原始邮件超时，请稍后重试": "Waktu memuat email mentah habis, coba lagi nanti",
  "加载原始邮件超时，请重试": "Waktu memuat email mentah habis, silakan coba lagi",
  "加载失败": "Gagal memuat",
  "加载失败: ${escapeHtml(data.error)}": "Gagal memuat: ${escapeHtml(data.error)}",
  "加载失败: ${escapeHtml(error.message)}": "Gagal memuat: ${escapeHtml(error.message)}",
  "加载失败，点击「刷新」重试。": "Gagal memuat, klik \"Segarkan\" untuk mencoba lagi.",
  "加载失败，点击重试": "Gagal memuat, klik untuk coba lagi",
  "加载失败，请刷新重试": "Gagal memuat, segarkan lalu coba lagi",
  "加载失败，请点击查询重试": "Gagal memuat, klik Cari untuk mencoba lagi",
  "加载失败，请点击页面右上角的刷新重试。": "Gagal memuat, klik tombol Segarkan di kanan atas untuk mencoba lagi.",
  "加载普通邮箱本地保留统计失败": "Gagal memuat statistik penyimpanan lokal email reguler",
  "加载更多": "Muat Lebih Banyak",
  "加载更多搜索结果失败": "Gagal memuat hasil pencarian lainnya",
  "加载更多账号失败": "Gagal memuat akun lainnya",
  "加载更多邮件失败:": "Gagal memuat email lainnya:",
  "加载更多邮件超时": "Waktu memuat email lainnya habis",
  "加载更多邮件超时，请稍后重试": "Waktu memuat email lainnya habis, coba lagi nanti",
  "加载标签失败": "Gagal memuat label",
  "加载此封图片": "Muat Gambar Email Ini",
  "加载皮肤列表失败": "Gagal memuat daftar tema",
  "加载设置失败": "Gagal memuat pengaturan",
  "加载账号信息失败": "Gagal memuat info akun",
  "加载账号转发元信息失败:": "Gagal memuat metadata penerusan akun:",
  "加载账号转发日志失败": "Gagal memuat log penerusan akun",
  "加载转发历史失败": "Gagal memuat riwayat penerusan",
  "加载转发失败记录失败": "Gagal memuat catatan kegagalan penerusan",
  "加载邮件失败": "Gagal memuat email",
  "加载邮件详情失败": "Gagal memuat detail email",
  "加载邮件详情超时，请稍后重试": "Waktu memuat detail email habis, coba lagi nanti",
  "加载邮件详情超时，请重试": "Waktu memuat detail email habis, silakan coba lagi",
  "加载项目列表失败": "Gagal memuat daftar proyek",
  "加载项目列表失败，请稍后重试": "Gagal memuat daftar proyek, coba lagi nanti",
  "包含垃圾箱新邮件": "Sertakan email baru di Spam",
  "包含无效的 ID": "Memuat ID yang tidak valid",
  "包含附件": "Ada Lampiran",
  "区域": "Wilayah",
  "升级中...": "Memperbarui...",
  "升级失败": "Pembaruan gagal",
  "升级失败，已恢复旧版本": "Pembaruan gagal, versi lama telah dipulihkan",
  "升级完成": "Pembaruan selesai",
  "单个新账号": "Satu Akun Baru",
  "单账号重试任务": "Tugas Coba Ulang Akun Tunggal",
  "单账号重试完成": "Coba ulang akun tunggal selesai",
  "占位符。建议优先使用": "sebagai placeholder. Disarankan mengutamakan",
  "占位符（邮箱前缀仅保留字母数字并小写，可对接 Resin 粘性代理）。建议优先使用": "sebagai placeholder (awalan email hanya huruf/angka kecil, cocok untuk sticky proxy Resin). Disarankan mengutamakan",
  "占位符，自动授权时也会按该邮箱展开并走代理。建议优先使用": "sebagai placeholder; saat otorisasi otomatis juga akan diisi sesuai email tersebut dan melewati proksi. Disarankan mengutamakan",
  "原始邮件": "Email Mentah",
  "原始邮件下载已开始": "Unduhan email mentah dimulai",
  "原始邮件为空": "Email mentah kosong",
  "原始邮件包含完整邮件头和路由信息，请谨慎分享。": "Email mentah memuat header lengkap dan informasi rute, harap berhati-hati saat membagikan.",
  "原始邮件已复制": "Email mentah disalin",
  "原始邮件：${currentEmailDetail.subject}": "Email Mentah: ${currentEmailDetail.subject}",
  "原收信账号已删除，请重新绑定或显式解除绑定。": "Akun penerima asal telah dihapus, silakan tautkan ulang atau lepaskan tautan.",
  "参数不完整": "Parameter tidak lengkap",
  "参数无效": "Parameter tidak valid",
  "发件人": "Pengirim",
  "发件人邮箱": "Email Pengirim",
  "发件人：${escapeHtml(policy.senders || '不限')}": "Pengirim: ${escapeHtml(policy.senders || 'Tanpa batas')}",
  "发件地址": "Alamat Pengirim",
  "发件账号": "Akun Pengirim",
  "发信权限不足或授权已失效，请重新完成 Graph 授权后再试": "Izin kirim email kurang atau otorisasi kedaluwarsa, selesaikan ulang otorisasi Graph lalu coba lagi",
  "发现新版本": "Versi Baru Tersedia",
  "发生未知错误": "Terjadi galat tak dikenal",
  "发送中...": "Mengirim...",
  "发送测试消息": "Kirim Pesan Uji",
  "发送请求过于频繁，请在 ${retryAfter} 秒后重试": "Permintaan kirim terlalu sering, coba lagi dalam ${retryAfter} detik",
  "发送请求过于频繁，请稍后重试": "Permintaan kirim terlalu sering, coba lagi nanti",
  "取消": "Batal",
  "取消 Windows 在线升级失败": "Gagal membatalkan pembaruan daring Windows",
  "取消 Windows 在线升级超时": "Waktu pembatalan pembaruan daring Windows habis",
  "取消中...": "Membatalkan...",
  "取消全选": "Batal Pilih Semua",
  "取消全选${scopeLabel}": "Batal Pilih Semua ${scopeLabel}",
  "取消分享": "Batalkan Berbagi",
  "取消分享失败": "Gagal membatalkan berbagi",
  "取消分享失败:": "Gagal membatalkan berbagi:",
  "取消升级": "Batalkan Pembaruan",
  "取消当前列表": "Batal Pilih Daftar Ini",
  "取消转发": "Matikan Penerusan",
  "取消转发 (${disableForwardingCount})": "Matikan Penerusan (${disableForwardingCount})",
  "取消转发${disableForwardingChecked.length !== checked.length ? ` (${disableForwardingChecked.length})` : ''}": "Matikan Penerusan${disableForwardingChecked.length !== checked.length ? ` (${disableForwardingChecked.length})` : ''}",
  "只填写域名部分，不带": "Isi bagian domain saja, tanpa",
  "只填写群机器人的 Webhook 地址，系统会以文本消息推送新邮件摘要。": "Cukup isi URL Webhook bot grup; sistem akan mengirim ringkasan email baru sebagai pesan teks.",
  "只填邮箱+密码，由系统自动化登录微软完成授权（默认 GraphAPI，也可选手动切到 IMAP 授权）。适合没有现成 refresh_token、想自动授权的场景；授权成功后会写入邮箱列表。但是由于微软风控等原因，实际上很多账号导入进来就是自动授权不了的，这种情况用同一个IP先登录成功一次，后续应该就能自动授权了": "Cukup isi email + sandi, sistem akan masuk otomatis ke Microsoft untuk menyelesaikan otorisasi (bawaan GraphAPI, dapat diubah ke IMAP). Cocok bila belum memiliki refresh_token; setelah berhasil akun akan masuk ke daftar email. Karena pengendalian risiko Microsoft, sebagian akun mungkin gagal otorisasi otomatis—coba masuk manual sekali dari IP yang sama terlebih dahulu.",
  "只支持把垃圾邮件移回收件箱": "Hanya mendukung pemindahan email Spam kembali ke Kotak Masuk",
  "只看失败": "Hanya yang Gagal",
  "只能在同父级内排序": "Hanya dapat diurutkan dalam grup induk yang sama",
  "只读保持现有对外查询与上传暂存能力；读写额外开放正式账号的导入与删除端点。": "Mode Baca Saja mempertahankan akses kueri eksternal dan unggah sementara; mode Baca & Tulis juga membuka endpoint impor serta hapus akun resmi.",
  "只读（readonly）": "Baca Saja (readonly)",
  "可先手动点击“换取并预览”查看结果；也可以直接点击“直接保存（自动换取）”，系统会在保存前自动换取 Token。若修改了邮箱、密码或授权回调 URL，会要求重新换取。": "Anda dapat mengeklik \"Tukar & Pratinjau\" terlebih dahulu untuk melihat hasil, atau langsung mengeklik \"Simpan Langsung (Tukar Otomatis)\" agar sistem menukar Token sebelum menyimpan. Jika email, sandi, atau URL callback diubah, penukaran ulang diperlukan.",
  "可显式直连。": "untuk koneksi langsung secara eksplisit.",
  "可查看邮件": "Email yang Dapat Dilihat",
  "可见范围": "Cakupan Tampilan",
  "可见范围：${escapeHtml(formatEmailShareVisibility(share))}": "Cakupan tampilan: ${escapeHtml(formatEmailShareVisibility(share))}",
  "可选": "Opsional",
  "可选。仅用于 Telegram 转发与测试发送，支持 `http://`、`socks5://`、`direct` / `直连`。": "Opsional. Hanya untuk penerusan & uji kirim Telegram; mendukung `http://`, `socks5://`, `direct`.",
  "可选。留空时默认使用 SMTP 用户名作为发件人邮箱。": "Opsional. Kosongkan untuk memakai nama pengguna SMTP sebagai email pengirim.",
  "可选。群组开启话题（Topics）后，填写话题 ID 可将消息发送到指定话题。": "Opsional. Jika grup mengaktifkan Topik (Topics), isi ID Topik untuk mengirim pesan ke topik tersebut.",
  "可选来源": "Sumber Tersedia",
  "可选，填写机器人签名校验密钥": "Opsional, isi kunci verifikasi tanda tangan bot",
  "可选，如 socks5://user:pass@host:port": "Opsional, mis. socks5://user:pass@host:port",
  "可选，将写入本次新增账号": "Opsional, akan disimpan ke akun baru ini",
  "可选；多个域名使用英文逗号分隔。": "Opsional; pisahkan beberapa domain dengan koma.",
  "同步": "Sinkronkan",
  "同步 / 只读核对": "Sinkronkan / Cek Baca Saja",
  "同类型可添加多个通知目标，供不同来源复用。": "Beberapa tujuan notifikasi sejenis dapat ditambahkan untuk dipakai ulang oleh berbagai sumber.",
  "名称": "Nama",
  "名称已存在或配置仍被引用": "Nama sudah ada atau konfigurasi masih digunakan",
  "名称（可选）": "Nama (Opsional)",
  "后台同步失败，已保留本地邮件列表": "Sinkronisasi latar gagal, daftar email lokal tetap dipertahankan",
  "后台同步失败：${errorMessage}": "Sinkronisasi latar gagal: ${errorMessage}",
  "向飞书群推送邮件摘要，可选开启签名校验。": "Kirim ringkasan email ke grup Feishu, opsional dengan verifikasi tanda tangan.",
  "含附件": "Ada Lampiran",
  "启动 Docker 在线更新": "Mulai Pembaruan Daring Docker",
  "启动普通邮箱本地缓存清理失败": "Gagal memulai pembersihan cache lokal email reguler",
  "启用": "Aktifkan",
  "启用 AI 生成用户名": "Aktifkan Pembuatan Nama Pengguna AI",
  "启用 SMTP 转发时必须填写 SMTP 主机": "Host SMTP wajib diisi saat mengaktifkan penerusan SMTP",
  "启用 SMTP 转发时必须填写转发到邮箱": "Email tujuan wajib diisi saat mengaktifkan penerusan SMTP",
  "启用 TG 转发时必须填写 Telegram Bot Token": "Telegram Bot Token wajib diisi saat mengaktifkan penerusan Telegram",
  "启用 TG 转发时必须填写 Telegram Chat ID": "Telegram Chat ID wajib diisi saat mengaktifkan penerusan Telegram",
  "启用 WebDAV 备份": "Aktifkan Cadangan WebDAV",
  "启用 WebDAV 备份时必须填写 WebDAV 目录 URL": "URL direktori WebDAV wajib diisi saat mengaktifkan cadangan WebDAV",
  "启用主号": "Aktifkan Akun Utama",
  "启用企业微信转发时必须填写 Webhook 地址": "URL Webhook wajib diisi saat mengaktifkan penerusan WeCom",
  "启用信任模式": "Aktifkan Mode Tepercaya",
  "启用失败": "Gagal mengaktifkan",
  "启用成功": "Berhasil diaktifkan",
  "启用旧版定时刷新": "Aktifkan Penyegaran Terjadwal Lama",
  "启用普通邮箱本地保留": "Aktifkan Penyimpanan Lokal Email Reguler",
  "启用渠道": "Aktifkan Kanal",
  "启用皮肤失败": "Gagal mengaktifkan tema",
  "启用账号": "Aktifkan Akun",
  "启用账号失败": "Gagal mengaktifkan akun",
  "启用飞书转发时必须填写 Webhook 地址": "URL Webhook wajib diisi saat mengaktifkan penerusan Feishu",
  "和": "dan",
  "回退代理 1": "Proksi Cadangan 1",
  "回退代理 2": "Proksi Cadangan 2",
  "回退时间参数无效": "Parameter waktu mundur tidak valid",
  "回退游标后，会按当前转发时间范围重新扫描最近邮件；已成功转发过的邮件仍会被去重。": "Setelah memundurkan kursor, email terbaru dalam rentang waktu saat ini akan dipindai ulang; email yang sudah diteruskan tidak dikirim ulang.",
  "回退游标后，按当前通知来源规则与时间范围补扫最近邮件；已成功投递的邮件仍会去重。": "Setelah memundurkan kursor, email terbaru dipindai ulang sesuai aturan sumber dan rentang waktu; email yang sudah terkirim tidak dikirim ulang.",
  "回退游标并重扫": "Mundurkan Kursor & Pindai Ulang",
  "回退转发游标": "Mundurkan Kursor Penerusan",
  "固定周期全量刷新可能刚好错过微软返回新 Refresh Token 的时间窗口，继续使用旧令牌可能导致账号失效。新策略会每日检查临近到期账号。选择到期或停用模式后旧策略会永久关闭，旧 Cron 和周期值保留但不能重新启用。": "Penyegaran penuh berkala tetap dapat melewatkan jendela rotasi Refresh Token Microsoft sehingga akun kedaluwarsa. Strategi baru memeriksa akun yang mendekati kedaluwarsa setiap hari. Setelah memilih mode masa berlaku atau nonaktif, strategi lama ditutup permanen (nilai Cron dan periode lama tetap tersimpan namun tidak bisa diaktifkan lagi).",
  "国际区": "Internasional",
  "在主代理、回退代理 1 之后继续尝试。填写": "Dicoba setelah proksi utama dan proksi cadangan 1 gagal. Isi",
  "在企业微信群机器人里复制完整 Webhook 地址即可，无需额外配置 Bot Token 或 Chat ID。": "Salin URL Webhook lengkap dari bot grup WeCom; tidak perlu Bot Token atau Chat ID tambahan.",
  "地址 / 标签 / 备注": "Alamat / Label / Catatan",
  "垃圾邮件": "Spam",
  "垃圾邮件为空": "Spam kosong",
  "域名": "Domain",
  "基础信息": "Informasi Dasar",
  "填写": "Isi",
  "填写外部访问的 http(s) 域名根地址，不含路径；留空时按当前访问地址自动生成。": "Isi alamat root domain http(s) eksternal tanpa path; kosongkan untuk memakai alamat akses saat ini secara otomatis.",
  "填写目录地址，系统会自动追加备份文件名。请先在 WebDAV 服务中创建目录；例如坚果云创建 mailBackup 后，这里填写 https://dav.jianguoyun.com/dav/mailBackup。": "Isi URL direktori, sistem otomatis menambahkan nama berkas cadangan. Buat direktori terlebih dahulu di layanan WebDAV (mis. https://dav.jianguoyun.com/dav/mailBackup).",
  "处理中": "Memproses",
  "处理中...": "Memproses...",
  "处理中…": "Memproses…",
  "备份 Cron 表达式": "Ekspresi Cron Cadangan",
  "备注": "Catatan",
  "备注与别名": "Catatan & Alias",
  "备注（可选）": "Catatan (Opsional)",
  "复制": "Salin",
  "复制中...": "Menyalin...",
  "复制失败，请手动复制": "Gagal menyalin, silakan salin manual",
  "复制失败，请手动选择复制": "Gagal menyalin, silakan pilih dan salin manual",
  "复制版本号": "Salin Nomor Versi",
  "复制邮箱": "Salin Email",
  "复制邮箱 (${checked.length})": "Salin Email (${checked.length})",
  "复制邮箱+别名": "Salin Email+Alias",
  "复制邮箱+别名 (${checked.length})": "Salin Email+Alias (${checked.length})",
  "复制邮箱+别名 (${selectedIds.length})": "Salin Email+Alias (${selectedIds.length})",
  "复制链接和访问码": "Salin Tautan & Kode Akses",
  "复制飞书群自定义机器人的 Webhook。保存后不回显，留空保留已有配置。": "Salin Webhook bot kustom grup Feishu. Tidak ditampilkan ulang setelah disimpan; kosongkan untuk mempertahankan konfigurasi.",
  "外观皮肤": "Tema Tampilan",
  "多个地址用逗号、分号或换行分隔": "Pisahkan beberapa alamat dengan koma, titik koma, atau baris baru",
  "天": "hari",
  "失败": "Gagal",
  "失败邮箱": "Email Gagal",
  "失败邮箱已重置为可领取": "Email gagal telah direset menjadi siap diambil",
  "失败重试": "Coba Ulang yang Gagal",
  "如果要求对接的功能比较完整，建议直接对接": "Jika membutuhkan integrasi fitur yang lengkap, disarankan terhubung langsung ke",
  "存储统计": "Statistik Penyimpanan",
  "安装 Git 皮肤": "Pasang Tema Git",
  "安装 Git 皮肤失败": "Gagal memasang tema Git",
  "安装 Git 皮肤失败: {sanitize_error_details(str(exc))}": "Gagal memasang tema Git: {sanitize_error_details(str(exc))}",
  "安装上传皮肤": "Pasang Tema Unggahan",
  "安装上传皮肤失败": "Gagal memasang tema unggahan",
  "安装上传皮肤失败: {sanitize_error_details(str(exc))}": "Gagal memasang tema unggahan: {sanitize_error_details(str(exc))}",
  "完整 API": "API Lengkap",
  "完整 Graph 权限（读 / 写 / 发信）": "Izin Graph Penuh (Baca / Tulis / Kirim)",
  "完整地址或域名": "Alamat Lengkap atau Domain",
  "完整收件域名": "Domain Penerima Lengkap",
  "完整收件邮箱地址": "Alamat Email Penerima Lengkap",
  "完整邮箱地址": "Alamat Email Lengkap",
  "定时刷新开关、周期策略与请求节奏": "Sakelar penyegaran terjadwal, strategi periode, dan jeda permintaan",
  "密码": "Sandi",
  "密码 / App Password": "Sandi / Sandi Aplikasi",
  "密码${account?.password_configured ? '已配置' : '未配置'} · 接码 URL ${account?.code_url_configured ? '已配置' : '未配置'}": "Sandi ${account?.password_configured ? 'Terkonfigurasi' : 'Belum Dikonfigurasi'} · URL Kode ${account?.code_url_configured ? 'Terkonfigurasi' : 'Belum Dikonfigurasi'}",
  "密码:": "Sandi:",
  "密码不能为空": "Sandi wajib diisi",
  "密码已复制": "Sandi disalin",
  "密码或授权码": "Sandi atau Kode Otorisasi",
  "密码至少 6 个字符": "Sandi minimal 6 karakter",
  "密码错误": "Sandi salah",
  "密码长度至少为 8 位": "Sandi minimal 8 karakter",
  "密码（保存时可选）": "Sandi (Opsional saat menyimpan)",
  "对外 API Key": "API Key Eksternal",
  "对外 API Key 权限": "Izin API Key Eksternal",
  "对外 API Key 权限必须是 readonly 或 readwrite": "Izin API Key eksternal harus readonly atau readwrite",
  "对应 Cloudflare Temp Email 的 ADMIN_PASSWORD": "Sesuai dengan ADMIN_PASSWORD pada Cloudflare Temp Email",
  "导入": "Impor",
  "导入中...": "Mengimpor...",
  "导入临时邮箱失败": "Gagal mengimpor email sementara",
  "导入失败": "Gagal mengimpor",
  "导入完成": "Impor selesai",
  "导入方式": "Metode Impor",
  "导入进度: ${eventData.imported}/${eventData.total} (${percent}%) - 新增 ${eventData.added}，更新 ${eventData.updated}": "Progres impor: ${eventData.imported}/${eventData.total} (${percent}%) - Baru ${eventData.added}, Diperbarui ${eventData.updated}",
  "导入邮箱账号": "Impor Akun Email",
  "导出": "Ekspor",
  "导出 (${checked.length})": "Ekspor (${checked.length})",
  "导出 (${selectedIds.length})": "Ekspor (${selectedIds.length})",
  "导出全部分组并按 Cron 上传": "Ekspor semua grup dan unggah sesuai jadwal Cron",
  "导出失败": "Gagal mengekspor",
  "导出成功": "Ekspor berhasil",
  "导出文件包含敏感信息（Refresh Token），请妥善保管": "Berkas ekspor berisi informasi sensitif (Refresh Token), simpan dengan aman",
  "导出邮箱": "Ekspor Email",
  "将下载 ${targetVersion} 并自动重启应用，确认继续？": "Akan mengunduh ${targetVersion} dan memulai ulang aplikasi secara otomatis. Lanjutkan?",
  "将启动 Docker 在线更新，容器可能会自动重启。确认继续？": "Pembaruan daring Docker akan dimulai dan container mungkin dimulai ulang otomatis. Lanjutkan?",
  "将所选 Outlook 账号加入自动化授权队列": "Masukkan akun Outlook terpilih ke antrean otorisasi otomatis",
  "尚无目录。Web 管理连接可用后，点击“同步”。": "Belum ada daftar. Klik \"Sinkronkan\" setelah koneksi manajemen Web aktif.",
  "尚未执行备份。保存设置后，调度器重启时会加载新的 Cron 计划。": "Belum pernah mencadangkan. Setelah pengaturan disimpan, jadwal Cron baru dimuat ulang.",
  "尝试使用\"获取 Refresh Token\"功能，重新为该账号生成一个新的 Token。": "Coba gunakan fitur \"Ambil Refresh Token\" untuk membuat Token baru bagi akun ini.",
  "展开": "Bentangkan",
  "展开分组栏": "Bentangkan Panel Grup",
  "展示创建时间": "Tampilkan Waktu Dibuat",
  "展示排序值": "Tampilkan Nilai Urutan",
  "展示组ID": "Tampilkan ID Grup",
  "已${actionLabel} ${data.updated_count} 个账号": "Berhasil ${actionLabel} ${data.updated_count} akun",
  "已为 ${eligibleCount} 个账号${actionLabel}": "Berhasil ${actionLabel} untuk ${eligibleCount} akun",
  "已保存 {len(cleaned_aliases)} 个别名": "{len(cleaned_aliases)} alias disimpan",
  "已保存邮件：": "Email Tersimpan:",
  "已保存，留空不修改": "Tersimpan, kosongkan jika tidak diubah",
  "已停止${taskLabel}任务": "Tugas ${taskLabel} dihentikan",
  "已停用": "Nonaktif",
  "已允许访客操作": "Aksi pengunjung diizinkan",
  "已入库": "yang sudah tersimpan",
  "已全部取消转发": "Semua penerusan dimatikan",
  "已全部开启转发": "Semua penerusan diaktifkan",
  "已关闭访客操作": "Aksi pengunjung dinonaktifkan",
  "已删除 ${data.deleted || accountIds.length} 个账号": "${data.deleted || accountIds.length} akun dihapus",
  "已删除 ${deletedAccounts.length} 个账号": "${deletedAccounts.length} akun dihapus",
  "已删除 ${deletedEmails.length} 个${resourceLabel}": "${deletedEmails.length} ${resourceLabel} dihapus",
  "已删除 ${deletedIds.size} 封，失败 ${result.failed_count || 0} 封": "Dihapus ${deletedIds.size} email, gagal ${result.failed_count || 0} email",
  "已删除 {len(deleted_emails)} 个临时邮箱": "{len(deleted_emails)} email sementara dihapus",
  "已删除渠道": "Kanal Terhapus",
  "已删除账号 {stored_email}": "Akun {stored_email} dihapus",
  "已删除邮件": "Email Terhapus",
  "已删除邮件为空": "Email Terhapus kosong",
  "已删除项目 {project_key}": "Proyek {project_key} dihapus",
  "已加入自动授权": "Masuk antrean otorisasi otomatis",
  "已加入自动授权：${data.email || email || ''}": "Masuk otorisasi otomatis: ${data.email || email || ''}",
  "已加载": "Dimuat",
  "已加载 ${Math.min(loaded, total)} / ${total} 个邮箱": "Dimuat ${Math.min(loaded, total)} / ${total} email",
  "已加载 ${loaded} / ${total} 个邮箱": "Dimuat ${loaded} / ${total} email",
  "已加载全部 ${total} 个邮箱": "Semua ${total} email telah dimuat",
  "已升级到 ${completedVersion}": "Diperbarui ke ${completedVersion}",
  "已发送停止请求": "Permintaan henti dikirim",
  "已取消": "Dibatalkan",
  "已启用": "Aktif",
  "已回退转发游标并触发检查": "Kursor penerusan dimundurkan dan pemeriksaan dijalankan",
  "已在新窗口打开授权页面": "Halaman otorisasi dibuka di jendela baru",
  "已处理 ${accountIds.length} 个账号": "${accountIds.length} akun diproses",
  "已处理 {len(account_ids)} 个账号：新增 {added}，重新入队 {updated}，失败 {failed}": "Diproses {len(account_ids)} akun (baru {added}, antre ulang {updated}, gagal {failed})",
  "已处理 {requested_count} 个账号，": "Diproses {requested_count} akun, ",
  "已复制 ${emailList.length} 个邮箱地址": "${emailList.length} alamat email disalin",
  "已复制邮箱地址到剪贴板": "Alamat email disalin ke papan klip",
  "已完成": "Selesai",
  "已将 ${result.success_count} 封邮件设为已读": "${result.success_count} email ditandai dibaca",
  "已开启": "Aktif",
  "已开始清理普通邮箱本地缓存": "Pembersihan cache lokal email reguler dimulai",
  "已拦截 ${blockedRemoteCount} 处远程图片或样式": "${blockedRemoteCount} gambar atau gaya jarak jauh diblokir",
  "已拦截 ${blocked} 处远程图片或样式": "${blocked} gambar atau gaya jarak jauh diblokir",
  "已按最新配置同步邮箱池": "Pool email disinkronkan dengan konfigurasi terbaru",
  "已授权": "Terotorisasi",
  "已提交${taskLabel}任务": "Tugas ${taskLabel} dikirim",
  "已提交全量刷新任务": "Tugas segarkan penuh dikirim",
  "已提交失败重试任务": "Tugas coba ulang yang gagal dikirim",
  "已提交批量刷新任务": "Tugas segarkan massal dikirim",
  "已有 token 文本 → ②批量导入； 手动给新号授权入库 → ③🔑授权并保存； 已入库账号 token 挂了 → ④重新授权并刷新； 只有邮箱密码、想自动化授权 → ①当前页。": "Sudah punya teks token → ② Impor Massal; Otorisasi manual akun baru → ③ 🔑 Otorisasi & Simpan; Token akun tersimpan mati → ④ Otorisasi Ulang & Segarkan; Hanya punya email & sandi untuk otorisasi otomatis → ① Halaman Ini.",
  "已有 token 文本时按行批量入库。Outlook 格式：`邮箱----密码----client_id----refresh_token`（也支持后两列对调）。不负责向微软发起新授权。": "Impor massal per baris jika sudah memiliki teks token. Format Outlook: `email----sandi----client_id----refresh_token` (dua kolom terakhir boleh ditukar). Tidak meminta otorisasi baru ke Microsoft.",
  "已有任务在执行": "Sudah ada tugas yang sedang berjalan",
  "已有刷新任务在执行": "Sudah ada tugas penyegaran yang sedang berjalan",
  "已有标签": "Label yang Ada",
  "已生成 ${data.created_count || 0} 个临时邮箱${failedText}${failureSummaryText}": "Berhasil membuat ${data.created_count || 0} email sementara${failedText}${failureSummaryText}",
  "已生成 ${data.usernames.length} 个用户名": "${data.usernames.length} nama pengguna dibuat",
  "已生成随机 API Key，请保存设置": "API Key acak telah dibuat, silakan simpan pengaturan",
  "已移回收件箱": "Dipindahkan kembali ke Kotak Masuk",
  "已移回收件箱（${movedIds.size} 封）": "Dipindahkan ke Kotak Masuk (${movedIds.size} email)",
  "已缓存正文：": "Isi Tersimpan di Cache:",
  "已触发一次转发检查": "Pemeriksaan penerusan dijalankan",
  "已触发一次转发检查，请查看转发历史或容器日志": "Pemeriksaan penerusan dijalankan, lihat riwayat penerusan atau log container",
  "已设为已读 ${result.success_count} 封，失败 ${result.failed_count} 封": "Ditandai dibaca ${result.success_count} email, gagal ${result.failed_count} email",
  "已请求停止刷新任务": "Penghentian tugas penyegaran diminta",
  "已过期": "Kedaluwarsa",
  "已退出；自动重登仍开启，后续将重新登录": "Telah keluar; masuk ulang otomatis masih aktif dan akan masuk kembali nanti",
  "已选 ${checked.length} 项": "${checked.length} item dipilih",
  "已选 ${checked.length} 项${loadedScopeSuffix}": "${checked.length} item dipilih${loadedScopeSuffix}",
  "已选 ${checked.length} 项，可刷新 ${refreshableChecked.length} 项${loadedScopeSuffix}": "${checked.length} item dipilih, ${refreshableChecked.length} dapat disegarkan${loadedScopeSuffix}",
  "已选 ${count} 个标签": "${count} label dipilih",
  "已选 ${draft.scope_ids.length} 个来源，覆盖 ${accounts.length} 个邮箱，其中 ${accounts.filter(a => a.status === 'active').length} 个活跃。通知由来源规则决定。": "${draft.scope_ids.length} sumber dipilih, mencakup ${accounts.length} email (${accounts.filter(a => a.status === 'active').length} aktif). Notifikasi ditentukan oleh aturan sumber.",
  "已选 ${selected.length} 项：${selected.slice(0, 2).map(option => option.textContent).join('、')}${selected.length > 2 ? '…' : ''}": "${selected.length} dipilih: ${selected.slice(0, 2).map(option => option.textContent).join('、')}${selected.length > 2 ? '…' : ''}",
  "已选 ${selectedEmailIds.size} 项": "${selectedEmailIds.size} item dipilih",
  "已选 ${selectedIds.length} 项": "${selectedIds.length} item dipilih",
  "已选 ${selectedIds.length} 项，当前筛选外 ${hiddenSelectedCount} 项": "${selectedIds.length} item dipilih, ${hiddenSelectedCount} di luar filter saat ini",
  "已选 0 项": "0 item dipilih",
  "已选择 ${accountIds.length} 个账号": "${accountIds.length} akun dipilih",
  "已选来源": "Sumber Terpilih",
  "已配置": "Terkonfigurasi",
  "已配置代理": "Proksi Terkonfigurasi",
  "已配置，留空保留": "Terkonfigurasi, kosongkan untuk mempertahankan",
  "已配置，留空保留；填写新值替换": "Terkonfigurasi, kosongkan untuk mempertahankan; isi nilai baru untuk mengganti",
  "已重新加入自动授权：${data.email || email || ''}": "Dimasukkan ulang ke otorisasi otomatis: ${data.email || email || ''}",
  "已阻塞": "Terblokir",
  "常用样例": "Contoh Umum",
  "常规设置": "Pengaturan Umum",
  "并行": "Paralel",
  "并行 Worker 数": "Jumlah Worker Paralel",
  "应用到已勾选账号；留空并提交会清空账号级代理，改为继承分组代理。支持": "Diterapkan ke akun terpilih; kosongkan lalu simpan untuk menghapus proksi akun dan mewarisi proksi grup. Mendukung",
  "应用重启超时，请检查程序目录中的旧版本备份": "Waktu mulai ulang aplikasi habis, periksa cadangan versi lama di direktori aplikasi",
  "建议设置为 5-10 秒，避免频繁请求触发 API 限流。": "Disarankan 5–10 detik agar tidak memicu batas permintaan API.",
  "开关、空间统计与缓存清理": "Sakelar, statistik ruang, dan pembersihan cache",
  "开启中...": "Mengaktifkan...",
  "开启后优先把账号的别名邮箱加入项目；没有别名的账号回退使用主邮箱。": "Jika aktif, email alias diprioritaskan masuk ke proyek; akun tanpa alias tetap memakai email utama.",
  "开启后，持有该分享链接的人可以把垃圾邮件移回收件箱。确定开启吗？": "Jika diaktifkan, pemegang tautan berbagi ini dapat memindahkan email Spam ke Kotak Masuk. Yakin ingin mengaktifkan?",
  "开启后，访客可将垃圾邮件移回收件箱；关闭时，分享链接仅供查看。": "Jika aktif, pengunjung dapat memindahkan Spam ke Kotak Masuk; jika mati, tautan hanya untuk melihat.",
  "开启后，调度器会按下方 Cron 表达式上传备份文件。": "Jika aktif, penjadwal mengunggah berkas cadangan sesuai ekspresi Cron di bawah.",
  "开启后，顶部导航显示「项目管理」入口，可在网页上创建项目、查看各状态计数、停用/恢复与删除项目；默认关闭。": "Jika aktif, menu \"Kelola Proyek\" muncul di navigasi atas untuk membuat, memantau status, menonaktifkan/memulihkan, dan menghapus proyek; bawaan nonaktif.",
  "开启自动重登时，退出后仍会重新登录；持续退出请先关闭自动重登。人工账户操作需要在 Apple 官方页面完成。": "Saat masuk ulang otomatis aktif, sistem akan masuk kembali setelah keluar; matikan dulu jika ingin tetap keluar. Tindakan akun manual dilakukan di situs resmi Apple.",
  "开启转发": "Aktifkan Penerusan",
  "开启转发 (${enableForwardingCount})": "Aktifkan Penerusan (${enableForwardingCount})",
  "开启转发${enableForwardingChecked.length !== checked.length ? ` (${enableForwardingChecked.length})` : ''}": "Aktifkan Penerusan${enableForwardingChecked.length !== checked.length ? ` (${enableForwardingChecked.length})` : ''}",
  "开始 ${authModeLabel} OAuth 授权流程...": "Memulai alur otorisasi OAuth ${authModeLabel}...",
  "开始 {mode_label} OAuth 授权": "Memulai otorisasi OAuth {mode_label}",
  "开始刷新 ${data.email || '-'}": "Mulai menyegarkan ${data.email || '-'}",
  "开始批量 ${authModeLabel} OAuth 授权...": "Memulai otorisasi OAuth ${authModeLabel} massal...",
  "开始批量授权，共 ${queue.length} 个账号（串行）": "Memulai otorisasi massal untuk ${queue.length} akun (serial)",
  "开始授权": "Mulai Otorisasi",
  "开始重试 ${accountEmail}": "Mulai mencoba ulang ${accountEmail}",
  "异常信息:": "Info Kesalahan:",
  "引用与待处理": "Referensi & Tertunda",
  "当前": "Saat Ini",
  "当前分组": "Grup Saat Ini",
  "当前列表": "Daftar Saat Ini",
  "当前升级阶段不能取消": "Tahap pembaruan saat ini tidak dapat dibatalkan",
  "当前对外 API Key 权限为只读（readonly），无权执行该写操作；": "Izin API Key eksternal saat ini hanya Baca Saja (readonly), tidak diizinkan menjalankan operasi tulis;",
  "当前展示本地保存状态。": "Menampilkan status penyimpanan lokal saat ini.",
  "当前文件夹中没有收到任何邮件": "Belum ada email di folder ini",
  "当前未设置独立规则，自动使用上层配置；可为所选来源新增转发规则。": "Belum ada aturan khusus, otomatis memakai konfigurasi induk; Anda dapat menambah aturan penerusan untuk sumber terpilih.",
  "当前未选择任何转发渠道，不会向外发送通知。": "Belum ada kanal penerusan yang dipilih, notifikasi tidak akan dikirim.",
  "当前没有进行中的全量刷新任务": "Tidak ada tugas segarkan penuh yang sedang berjalan",
  "当前版本": "Versi Saat Ini",
  "当前版本没有可安装的更新": "Tidak ada pembaruan untuk versi saat ini",
  "当前版本：${currentVersion || '-'} / 最新版本：${latestVersion || '-'}": "Versi Saat Ini: ${currentVersion || '-'} / Versi Terbaru: ${latestVersion || '-'}",
  "当前版本：v": "Versi Saat Ini: v",
  "当前生效模式由独立刷新策略页面管理。": "Mode yang berlaku dikelola di halaman Strategi Penyegaran.",
  "当前生效模式：${modeLabel}。旧刷新策略已永久关闭，不能再次开启。": "Mode Aktif: ${modeLabel}. Strategi penyegaran lama telah dimatikan permanen.",
  "当前生效模式：${modeLabel}。旧周期字段保留但只读；选择新模式并保存后，旧策略会永久关闭。": "Mode Aktif: ${modeLabel}. Kolom periode lama hanya baca; memilih dan menyimpan mode baru akan mematikan strategi lama secara permanen.",
  "当前生效模式：${modeLabel}。本区旧启停、Cron 和周期配置正在控制自动刷新。": "Mode Aktif: ${modeLabel}. Konfigurasi aktif/nonaktif, Cron, dan periode lama di bagian ini sedang mengatur penyegaran otomatis.",
  "当前登录密码": "Sandi Masuk Saat Ini",
  "当前登录密码错误": "Sandi masuk saat ini salah",
  "当前皮肤": "Tema Saat Ini",
  "当前筛选条件下暂无邮箱": "Tidak ada email yang cocok dengan filter saat ini",
  "当前账号": "Akun Saat Ini",
  "当前账号不支持 Graph 基础发信": "Akun saat ini tidak mendukung pengiriman email Graph dasar",
  "当前账号处理完成后会结束任务": "Tugas akan berhenti setelah akun saat ini selesai diproses",
  "当前账号已变化，请重新打开写邮件窗口后再提交": "Akun aktif telah berubah, buka ulang jendela tulis email sebelum mengirim",
  "当前账号已变化，请重新选择账号后再授权": "Akun aktif telah berubah, pilih ulang akun sebelum otorisasi",
  "当前转发游标": "Kursor Penerusan Saat Ini",
  "当前邮件不在垃圾箱": "Email ini tidak berada di folder Spam",
  "当前邮箱账号": "Akun Email Saat Ini",
  "当前邮箱：": "Email Saat Ini:",
  "影响时间展示与 Cron 调度。": "Memengaruhi tampilan waktu dan penjadwalan Cron.",
  "待入库账号": "Akun yang Akan Disimpan",
  "待发送": "Menunggu Kirim",
  "待核对": "Perlu Dicek",
  "待领取": "Siap Diambil",
  "微软未返回有效期时用于估算；如果微软提供有效期，则优先使用微软值。": "Dipakai untuk perkiraan bila Microsoft tidak mengembalikan masa berlaku; nilai dari Microsoft tetap diutamakan bila ada.",
  "怎么选：": "Cara memilih:",
  "总数": "Total",
  "总邮箱数": "Total Email",
  "恢复": "Pulihkan",
  "恢复后账号可重新参与领取、Token 刷新和已配置的自动转发。": "Setelah dipulihkan, akun dapat kembali diambil, disegarkan Token-nya, dan diteruskan otomatis.",
  "恢复经典皮肤": "Pulihkan Tema Klasik",
  "恢复项目失败": "Gagal memulihkan proyek",
  "恢复项目失败，请稍后重试": "Gagal memulihkan proyek, coba lagi nanti",
  "成功": "Berhasil",
  "成功 ${successCount}，失败 ${failedCount}": "Berhasil ${successCount}, gagal ${failedCount}",
  "成功删除 ${result.success_count || deletedIds.size} 封邮件": "Berhasil menghapus ${result.success_count || deletedIds.size} email",
  "成功处理 {count} 个临时邮箱": "Berhasil memproses {count} email sementara",
  "成功处理 {count} 个账号": "Berhasil memproses {count} akun",
  "成功导入 {added_count} 个账号": "Berhasil mengimpor {added_count} akun",
  "成功邮箱": "Email Berhasil",
  "我知道了": "Mengerti",
  "或": "atau",
  "所属分组": "Grup",
  "所属分组: ${escapeHtml(groupName)}": "Grup: ${escapeHtml(groupName)}",
  "所有分组": "Semua Grup",
  "所有状态": "Semua Status",
  "所有获取方式均失败，以下是各方式的详细错误信息：": "Semua metode pengambilan gagal. Berikut rincian galat tiap metode:",
  "所选分享已删除": "Tautan berbagi terpilih dihapus",
  "所选分享已取消": "Tautan berbagi terpilih dibatalkan",
  "所选域名不属于当前 Cloudflare 渠道": "Domain terpilih bukan milik kanal Cloudflare saat ini",
  "所选来源中有 ${existing.length} 项已有转发规则，可在列表编辑；新增关联不会覆盖已有规则。": "${existing.length} sumber terpilih sudah memiliki aturan penerusan dan dapat diedit di daftar; menambah relasi baru tidak menimpa aturan yang ada.",
  "所选账号${finishedLabel}": "Akun terpilih ${finishedLabel}",
  "所选账号中没有可刷新的 Outlook 账号": "Tidak ada akun Outlook yang dapat disegarkan pada pilihan ini",
  "所选账号中没有可加入自动授权的 Outlook 账号": "Tidak ada akun Outlook yang dapat dimasukkan ke otorisasi otomatis pada pilihan ini",
  "所选账号已全部取消转发": "Penerusan telah dimatikan untuk semua akun terpilih",
  "所选账号已全部开启转发": "Penerusan telah diaktifkan untuk semua akun terpilih",
  "所选账号无需${label}": "Akun terpilih tidak perlu ${label}",
  "所选账号没有可复制的邮箱": "Tidak ada email yang dapat disalin dari akun terpilih",
  "所选邮件已全部为已读": "Semua email terpilih sudah ditandai dibaca",
  "手动上传": "Unggah Manual",
  "手动上传会立即上传“导出全部分组”的真实备份。": "Unggah manual langsung mengunggah cadangan penuh dari seluruh grup.",
  "手动上传备份需要输入登录密码": "Mengunggah cadangan manual memerlukan sandi masuk",
  "手动上传失败": "Unggah manual gagal",
  "手动下载": "Unduh Manual",
  "手动导入": "Impor Manual",
  "手动打开微软授权页、粘贴回调 URL，换取 Token 后保存": "Buka halaman otorisasi Microsoft secara manual, tempel URL callback, tukar Token lalu simpan",
  "打包中...": "Mengemas...",
  "打开": "Buka",
  "打开 🔑 授权并保存": "Buka 🔑 Otorisasi & Simpan",
  "打开刷新策略设置": "Buka Pengaturan Strategi Penyegaran",
  "打开批量导入邮箱": "Buka Impor Massal Email",
  "执行模式": "Mode Eksekusi",
  "扫描频率适用于所有来源，关键词与时间窗口仅用于普通邮箱。": "Frekuensi pemindaian berlaku untuk semua sumber; kata kunci dan jendela waktu hanya untuk email reguler.",
  "批量${actionLabel}失败": "Gagal ${actionLabel} massal",
  "批量${actionLabel}账号": "${actionLabel} Akun Massal",
  "批量修改所选规则": "Ubah Massal Aturan Terpilih",
  "批量删除": "Hapus Massal",
  "批量删除 (${selectedIds.length})": "Hapus Massal (${selectedIds.length})",
  "批量删除${resourceLabel}": "Hapus Massal ${resourceLabel}",
  "批量删除上传账号": "Hapus Massal Akun Unggahan",
  "批量删除分享": "Hapus Massal Berbagi",
  "批量删除失败": "Hapus massal gagal",
  "批量删除失败:": "Hapus massal gagal:",
  "批量删除失败: {str(e)}": "Hapus massal gagal: {str(e)}",
  "批量删除账号": "Hapus Massal Akun",
  "批量删除邮件": "Hapus Massal Email",
  "批量刷新": "Segarkan Massal",
  "批量刷新 Token": "Segarkan Token Massal",
  "批量刷新任务初始化失败": "Gagal menginisialisasi tugas segarkan massal",
  "批量刷新失败": "Segarkan massal gagal",
  "批量刷新完成：成功 ${data.success_count}${rotationSummary}，失败 ${data.failed_count}，跳过 ${data.skipped_count}": "Segarkan massal selesai: berhasil ${data.success_count}${rotationSummary}, gagal ${data.failed_count}, dilewati ${data.skipped_count}",
  "批量刷新请求失败": "Permintaan segarkan massal gagal",
  "批量加入自动授权": "Masuk Otorisasi Otomatis Massal",
  "批量加入自动授权失败": "Gagal memasukkan massal ke otorisasi otomatis",
  "批量加入自动授权失败:": "Gagal memasukkan massal ke otorisasi otomatis:",
  "批量取消": "Batalkan Massal",
  "批量取消分享": "Batalkan Berbagi Massal",
  "批量取消失败": "Pembatalan massal gagal",
  "批量取消失败:": "Pembatalan massal gagal:",
  "批量取消失败: {str(e)}": "Pembatalan massal gagal: {str(e)}",
  "批量完成": "Selesai Massal",
  "批量导出": "Ekspor Massal",
  "批量打标": "Label Massal",
  "批量授权": "Otorisasi Massal",
  "批量授权 (${selectedIds.length})": "Otorisasi Massal (${selectedIds.length})",
  "批量授权中": "Otorisasi Massal Berjalan",
  "批量授权中...": "Mengotorisasi massal...",
  "批量授权进行中，请等待完成": "Otorisasi massal sedang berjalan, harap tunggu hingga selesai",
  "批量授权队列已完成": "Antrean otorisasi massal selesai",
  "批量授权：开始处理 ${next.email || next.accountId}（剩余 ${remaining}）": "Otorisasi massal: memproses ${next.email || next.accountId} (tersisa ${remaining})",
  "批量操作模块尚未加载，请刷新页面后重试": "Modul aksi massal belum dimuat, muat ulang halaman lalu coba lagi",
  "批量生成暂仅支持 Cloudflare 临时邮箱": "Pembuatan massal saat ini hanya mendukung email sementara Cloudflare",
  "批量移除${resourceLabel}标签": "Lepas Massal Label ${resourceLabel}",
  "批量给${resourceLabel}添加标签": "Tambah Massal Label ke ${resourceLabel}",
  "批量编辑": "Edit Massal",
  "批量编辑 ${ids.length} 条规则": "Edit Massal ${ids.length} Aturan",
  "批量编辑仅支持同一来源范围的转发规则": "Edit massal hanya mendukung aturan penerusan dengan cakupan sumber yang sama",
  "批量设置代理失败": "Gagal mengatur proksi secara massal",
  "批量选择": "Pilih Massal",
  "找不到批量导入？四种添加 / 授权方式说明（入口与区别）": "Mencari impor massal? Penjelasan 4 metode tambah / otorisasi (akses & perbedaan)",
  "技术详情": "Detail Teknis",
  "抄送": "CC",
  "抄送:": "CC:",
  "把该邮件移回收件箱": "Pindahkan email ini kembali ke Kotak Masuk",
  "投递历史": "Riwayat Pengiriman",
  "投递历史表格，可左右滚动": "Tabel riwayat pengiriman, dapat digeser mendatar",
  "投递结果": "Hasil Pengiriman",
  "折叠": "Ciutkan",
  "折叠分组栏": "Ciutkan Panel Grup",
  "拉取 Git 皮肤超时": "Waktu mengunduh tema Git habis",
  "指定渠道": "Kanal Tertentu",
  "按 Cron 将“导出全部分组”的文件上传到 WebDAV 目录；Cron 时间使用常规设置里的时区。": "Unggah hasil ekspor semua grup ke direktori WebDAV sesuai jadwal Cron (mengikuti zona waktu Pengaturan Umum).",
  "按 Key / 名称过滤": "Filter menurut Key / Nama",
  "按 Refresh Token 的预计到期时间筛选每日候选账号。": "Filter kandidat akun harian berdasarkan perkiraan kedaluwarsa Refresh Token.",
  "按到期时间刷新": "Segarkan Menurut Masa Berlaku",
  "按周期全量刷新": "Segarkan Penuh Berkala",
  "按收件地址过滤，例如 user@gmail.com": "Filter menurut alamat penerima, mis. user@gmail.com",
  "按时间顺序查看邮件": "Urutkan email berdasarkan waktu",
  "按通用设置中的旧 Cron 或周期配置刷新全部 Outlook 账号，可能错过微软的轮换窗口。": "Menyegarkan semua akun Outlook memakai Cron atau periode lama di Pengaturan Umum; berisiko melewatkan jendela rotasi Microsoft.",
  "按通用设置中的旧 Cron 配置刷新全部 Outlook 账号，可能错过微软的轮换窗口。": "Menyegarkan semua akun Outlook memakai konfigurasi Cron lama di Pengaturan Umum; berisiko melewatkan jendela rotasi Microsoft.",
  "按通用设置中的旧周期配置刷新全部 Outlook 账号，可能错过微软的轮换窗口。": "Menyegarkan semua akun Outlook memakai konfigurasi periode lama di Pengaturan Umum; berisiko melewatkan jendela rotasi Microsoft.",
  "按邮箱、分组或 CF 来源通知，未独立配置时自动使用上层。": "Notifikasi berdasarkan email, grup, atau sumber CF; otomatis mewarisi konfigurasi induk bila belum diatur khusus.",
  "换取 Token 失败": "Gagal menukar Token",
  "换取 Token 失败:": "Gagal menukar Token:",
  "换取并预览": "Tukar & Pratinjau",
  "换取并预览只需要粘贴授权后的回调 URL。邮箱、密码、备注和目标分组仅在保存账号时使用，可稍后补充。": "Tukar & Pratinjau hanya memerlukan URL callback setelah otorisasi. Email, sandi, catatan, dan grup tujuan hanya diperlukan saat menyimpan akun.",
  "授权": "Otorisasi",
  "授权中": "Mengotorisasi",
  "授权任务不存在或已过期": "Tugas otorisasi tidak ditemukan atau sudah kedaluwarsa",
  "授权任务已创建，等待后端日志...": "Tugas otorisasi dibuat, menunggu log server...",
  "授权任务异常": "Kesalahan tugas otorisasi",
  "授权失败:": "Otorisasi gagal:",
  "授权并保存 Outlook 账号": "Otorisasi & Simpan Akun Outlook",
  "授权成功后，浏览器会跳转到一个空白页，请复制地址栏中的完整 URL 并粘贴到这里": "Setelah otorisasi berhasil, peramban akan beralih ke halaman kosong; salin URL lengkap dari bilah alamat lalu tempel di sini",
  "授权成功，已保存到正式账号": "Otorisasi berhasil, disimpan ke daftar akun resmi",
  "授权日志": "Log Otorisasi",
  "授权日志连接中断": "Koneksi log otorisasi terputus",
  "授权模式": "Mode Otorisasi",
  "授权模式:": "Mode Otorisasi:",
  "授权状态": "Status Otorisasi",
  "授权类型": "Jenis Otorisasi",
  "授权请求失败:": "Permintaan otorisasi gagal:",
  "授权进行中，请稍后再删除": "Otorisasi sedang berjalan, hapus nanti",
  "授权链接已复制到剪贴板": "Tautan otorisasi disalin ke papan klip",
  "排序": "Urutkan",
  "排序位置": "Posisi Urutan",
  "排序值": "Nilai Urutan",
  "排序值 ${escapeHtml(String(sortOrder))}": "Urutan ${escapeHtml(String(sortOrder))}",
  "排序值不能小于 0": "Nilai urutan tidak boleh kurang dari 0",
  "排序参数无效": "Parameter pengurutan tidak valid",
  "控制 Outlook/IMAP 普通邮箱列表元数据与部分正文是否保存到本机 SQLite。": "Mengatur apakah metadata daftar email reguler Outlook/IMAP dan sebagian isi pesan disimpan ke SQLite lokal.",
  "描述（可选）": "Deskripsi (Opsional)",
  "提交中...": "Mengirim...",
  "提交发送": "Kirim Email",
  "提交验证码": "Kirim Kode Verifikasi",
  "提前刷新天数": "Hari Penyegaran Lebih Awal",
  "提前刷新天数必须在 1-3650 天之间": "Hari penyegaran lebih awal harus antara 1–3650 hari",
  "搜索": "Cari",
  "搜索临时邮箱地址或标签...": "Cari alamat email sementara atau label...",
  "搜索主题、发件人或内容...": "Cari subjek, pengirim, atau isi...",
  "搜索关键词最多支持 200 个": "Kata kunci pencarian maksimal 200 kata",
  "搜索关键词最多支持 {ACCOUNT_SEARCH_MAX_TERMS} 个": "Kata kunci pencarian maksimal {ACCOUNT_SEARCH_MAX_TERMS} kata",
  "搜索失败": "Pencarian gagal",
  "搜索失败:": "Pencarian gagal:",
  "搜索失败，请重试": "Pencarian gagal, silakan coba lagi",
  "搜索标签...": "Cari label...",
  "搜索规则": "Cari aturan",
  "搜索邮件": "Cari Email",
  "搜索邮箱 / 备注": "Cari email / catatan",
  "搜索邮箱、备注或分组": "Cari email, catatan, atau grup",
  "搜索邮箱账号...": "Cari akun email...",
  "操作": "Aksi",
  "操作不存在": "Aksi tidak ditemukan",
  "操作失败": "Operasi gagal",
  "操作失败，请稍后重试": "Operasi gagal, coba lagi nanti",
  "操作失败，请重试": "Operasi gagal, silakan coba lagi",
  "操作权限：${escapeHtml(formatEmailShareActionPermission(share))}": "Izin aksi: ${escapeHtml(formatEmailShareActionPermission(share))}",
  "支持 {count} 和 {seed} 变量。": "Mendukung variabel {count} dan {seed}.",
  "支持多个别名。保存后，可直接用别名邮箱调用 API 获取该账号收到的邮件或验证码。": "Mendukung beberapa alias. Setelah disimpan, email alias dapat langsung dipakai memanggil API untuk mengambil email atau kode verifikasi.",
  "支持多选；不选渠道时不会执行自动转发。": "Bisa pilih lebih dari satu; tanpa kanal terpilih, penerusan otomatis tidak dijalankan.",
  "支持搜索和多项勾选，筛选不会清除已选来源。": "Mendukung pencarian dan banyak pilihan; memfilter tidak menghapus sumber yang sudah dipilih.",
  "收件人": "Penerima",
  "收件人:": "Penerima:",
  "收件箱": "Kotak Masuk",
  "收件箱为空": "Kotak Masuk kosong",
  "收件箱和垃圾邮件分别仅显示各自最新 ${count} 封邮件": "Kotak Masuk dan Spam masing-masing hanya menampilkan ${count} email terbaru",
  "收件箱和垃圾邮件分别仅显示各自最新的 N 封。": "Kotak Masuk dan Spam masing-masing hanya menampilkan N email terbaru.",
  "收信未绑定：可管理 Apple 地址，暂不可在本项目取信。": "Penerima belum ditautkan: dapat mengelola alamat Apple, namun belum bisa mengambil email di sini.",
  "收信绑定": "Ikatan Penerima",
  "收信绑定：${mailbox.email}（${mailbox.status === 'active' ? '账号启用' : '账号停用'}）。IMAP 是否可收信需在邮箱列表单独验证。": "Ikatan penerima: ${mailbox.email} (${mailbox.status === 'active' ? 'Akun Aktif' : 'Akun Nonaktif'}). Penerimaan IMAP perlu diverifikasi terpisah di daftar email.",
  "收起": "Ciutkan",
  "收起历史": "Ciutkan Riwayat",
  "收起失败": "Ciutkan yang Gagal",
  "收起表单": "Ciutkan Formulir",
  "敏感操作确认": "Konfirmasi Tindakan Sensitif",
  "数量": "Jumlah",
  "数量必须在 1-50 之间": "Jumlah harus antara 1–50",
  "数量必须在 1-{CLOUDFLARE_BATCH_GENERATE_MAX_COUNT} 之间": "Jumlah harus antara 1–{CLOUDFLARE_BATCH_GENERATE_MAX_COUNT}",
  "文件夹": "Folder",
  "新增「不加载邮件中的远程图片」开关（默认关闭）：开启后拦截邮件里的跟踪像素和远程样式，防止发件人获取你的 IP 和打开时间；正文上方可逐封放行。分享页和浏览器扩展同步支持。": "Fitur baru sakelar \"Jangan muat gambar jarak jauh\" (bawaan mati): memblokir piksel pelacak dan gaya jarak jauh agar pengirim tidak mengetahui IP serta waktu baca Anda; gambar dapat diizinkan per email.",
  "新增主号": "Tambah Akun Utama",
  "新增关联": "Tambah Relasi",
  "新增来源关联": "Tambah Relasi Sumber",
  "新增渠道": "Tambah Kanal",
  "新建标签": "Buat Label Baru",
  "新建渠道": "Buat Kanal Baru",
  "新建渠道必须填写管理员密码": "Sandi admin wajib diisi saat membuat kanal baru",
  "新建项目": "Proyek Baru",
  "新登录密码": "Sandi Masuk Baru",
  "新登录密码长度至少为 8 位": "Sandi masuk baru minimal 8 karakter",
  "无": "Tidak ada",
  "无 ${excludedTagFilters.size}": "Tanpa ${excludedTagFilters.size}",
  "无主题": "(Tanpa subjek)",
  "无可用域名": "Tidak ada domain tersedia",
  "无可用渠道": "Tidak ada kanal tersedia",
  "无效": "Tidak valid",
  "无法获取邮件，所有方式均失败": "Tidak dapat mengambil email, semua metode gagal",
  "无法验证分享链接可访问邮件范围": "Tidak dapat memverifikasi cakupan email tautan berbagi",
  "无详细错误信息": "Tidak ada rincian galat",
  "无错误": "Tanpa galat",
  "无需访问码": "Tanpa Kode Akses",
  "无（一级分组）": "Tidak ada (Grup Tingkat 1)",
  "无：C、D → 同时不拥有 C，也不拥有 D": "Tanpa: C, D → tidak memiliki label C maupun D",
  "旧刷新策略已关闭，不能再次选择或启用；旧 Cron 与周期值仍保留。": "Strategi penyegaran lama telah dimatikan dan tidak dapat diaktifkan lagi; nilai Cron dan periode lama tetap disimpan.",
  "旧刷新策略已关闭，不能重新启用": "Strategi penyegaran lama telah dimatikan dan tidak dapat diaktifkan kembali",
  "旧刷新策略已关闭，不能重新选择或启用": "Strategi penyegaran lama telah dimatikan dan tidak dapat dipilih atau diaktifkan kembali",
  "旧启停、Cron 与周期参数保留在通用设置中。": "Parameter aktif/nonaktif, Cron, dan periode lama tetap disimpan di Pengaturan Umum.",
  "旧周期全量刷新": "Segarkan Penuh Berkala (Lama)",
  "旧周期参数仅在独立刷新策略页选择“旧周期全量刷新”时生效；邮箱间隔适用于各类刷新操作。": "Parameter periode lama hanya berlaku bila memilih \"Segarkan Penuh Berkala (Lama)\" di halaman Strategi Penyegaran; jeda antar-email berlaku untuk semua operasi penyegaran.",
  "旧模式下关闭此开关会永久退役旧策略，不能重新启用；保存到期或停用模式也会自动关闭它。": "Mematikan sakelar ini pada mode lama akan menonaktifkan strategi lama secara permanen; menyimpan mode masa berlaku atau nonaktif juga otomatis mematikannya.",
  "旧版 Cron 当前为“${strategy.legacy_cron}”；每次触发都会全量刷新 Outlook 账号。": "Cron lama saat ini \"${strategy.legacy_cron}\"; setiap pemicuan menyegarkan penuh seluruh akun Outlook.",
  "旧版 Token 刷新配置": "Konfigurasi Penyegaran Token Lama",
  "旧版全量刷新周期为 ${strategy.legacy_interval_days} 天；其余旧字段和值保持不变。": "Periode segarkan penuh lama adalah ${strategy.legacy_interval_days} hari; kolom dan nilai lama lainnya tetap.",
  "旧版全量刷新周期（兼容保留）": "Periode Segarkan Penuh Lama (Kompatibilitas)",
  "旧版全量刷新触发方式": "Pemicu Segarkan Penuh Lama",
  "旧策略当前配置": "Konfigurasi Strategi Lama Saat Ini",
  "旧策略的限制：": "Keterbatasan strategi lama:",
  "时写入；若正式账号已存在则仅更新授权信息，保留原分组/标签/代理。账号代理支持": "; jika akun resmi sudah ada maka hanya memperbarui info otorisasi tanpa mengubah grup/label/proksi asal. Proksi akun mendukung",
  "时区": "Zona Waktu",
  "时间": "Waktu",
  "时间展示已生效，定时任务重启后生效": "Tampilan waktu langsung berlaku; tugas terjadwal berlaku setelah dimulai ulang",
  "时间：${formatDateTime(log.created_at)}": "Waktu: ${formatDateTime(log.created_at)}",
  "明确清除已有签名密钥": "Hapus kunci tanda tangan yang tersimpan",
  "昨天 ${hours}:${minutes}": "Kemarin ${hours}:${minutes}",
  "是否填写正确且没有多余的空格。": "sudah diisi dengan benar tanpa spasi berlebih.",
  "显示 ${filteredForwardingSourceOptions().length} / ${options.length} 项 · 已选 ${selected.length} 项": "Menampilkan ${filteredForwardingSourceOptions().length} / ${options.length} item · ${selected.length} dipilih",
  "显示 ${visible.length} / ${total} 条规则，已选 ${count} 条${mixed ? '；同一来源范围可批量编辑' : ''}": "Menampilkan ${visible.length} / ${total} aturan, ${count} dipilih${mixed ? '; cakupan sumber yang sama dapat diedit massal' : ''}",
  "显示 IMAP 密码": "Tampilkan Sandi IMAP",
  "显示/隐藏密码": "Tampilkan/Sembunyikan Sandi",
  "显示分组描述": "Tampilkan Deskripsi Grup",
  "显示列表": "Tampilkan Daftar",
  "显示堆栈/细节": "Tampilkan Stack/Detail",
  "显示密码": "Tampilkan Sandi",
  "显示邮件源": "Sumber Email",
  "普通邮箱": "Email Reguler",
  "普通邮箱依次匹配账号、分组和默认配置；CF 依次匹配完整地址、域名和 Worker 默认。指定渠道覆盖上层，关闭通知终止回退。": "Email reguler mencocokkan akun → grup → bawaan; CF mencocokkan alamat lengkap → domain → bawaan Worker. Kanal tertentu menimpa tingkat atas, dan mematikan notifikasi menghentikan pewarisan.",
  "普通邮箱分组": "Grup Email Reguler",
  "普通邮箱本地保留": "Penyimpanan Lokal Email Reguler",
  "普通邮箱本地保留未启用": "Penyimpanan lokal email reguler belum diaktifkan",
  "普通邮箱本地缓存正在清理中": "Cache lokal email reguler sedang dibersihkan",
  "普通邮箱本地缓存清理空闲": "Pembersihan cache lokal email reguler menganggur",
  "普通邮箱默认": "Bawaan Email Reguler",
  "暂无 ${providerName} 邮箱": "Belum ada email ${providerName}",
  "暂无 Cloudflare 渠道": "Belum ada kanal Cloudflare",
  "暂无临时邮箱": "Belum ada email sementara",
  "暂无任务日志": "Belum ada log tugas",
  "暂无分享记录": "Belum ada data berbagi",
  "暂无分组": "Belum ada grup",
  "暂无可下载的原始邮件内容": "Belum ada konten email mentah untuk diunduh",
  "暂无可复制的原始邮件内容": "Belum ada konten email mentah untuk disalin",
  "暂无备注": "Belum ada catatan",
  "暂无数据": "Belum ada data",
  "暂无标签": "Belum ada label",
  "暂无详细技术堆栈信息": "Tidak ada detail stack teknis",
  "暂无转发历史": "Belum ada riwayat penerusan",
  "暂无转发失败记录": "Belum ada catatan kegagalan penerusan",
  "暂无邮件": "Belum ada email",
  "暂无项目，点击右上角「新建项目」创建。": "Belum ada proyek, klik \"Proyek Baru\" di kanan atas untuk membuat.",
  "暂无预览内容": "(Tidak ada pratinjau)",
  "暂时无法校验邮件范围，请稍后重试": "Belum dapat memverifikasi cakupan email, coba lagi nanti",
  "暂时无法获取仓库版本信息": "Belum dapat mengambil info versi repositori",
  "暂时无法获取更新内容，可查看完整更新日志。": "Belum dapat memuat rincian pembaruan, silakan lihat log perubahan lengkap.",
  "更多功能": "Fitur Lainnya",
  "更多操作": "Aksi Lainnya",
  "更新": "Perbarui",
  "更新 Git 皮肤失败": "Gagal memperbarui tema Git",
  "更新 Git 皮肤失败: {sanitize_error_details(str(exc))}": "Gagal memperbarui tema Git: {sanitize_error_details(str(exc))}",
  "更新 Git 皮肤超时": "Waktu memperbarui tema Git habis",
  "更新中...": "Memperbarui...",
  "更新内容": "Catatan Pembaruan",
  "更新分享权限失败": "Gagal memperbarui izin berbagi",
  "更新分享权限失败:": "Gagal memperbarui izin berbagi:",
  "更新分组排序失败": "Gagal memperbarui urutan grup",
  "更新失败": "Gagal memperbarui",
  "更新并刷新中...": "Memperbarui & menyegarkan...",
  "更新授权并刷新": "Perbarui Otorisasi & Segarkan",
  "更新登录密码失败": "Gagal memperbarui sandi masuk",
  "最新": "Terbaru",
  "最新 ${maxEmailCount} 封": "${maxEmailCount} Terbaru",
  "最新邮件数量": "Jumlah Email Terbaru",
  "最近刷新": "Penyegaran Terakhir",
  "最近尝试 ${e(icTime(row.last_attempt))} · 失败次数 ${row.failures} · ${e(row.last_error || '无错误')}": "Percobaan terakhir ${e(icTime(row.last_attempt))} · Gagal ${row.failures}x · ${e(row.last_error || 'Tanpa galat')}",
  "最近成功 ${e(icTime(row.last_success))} · 下次尝试 ${e(icTime(row.next_attempt))}": "Berhasil terakhir ${e(icTime(row.last_success))} · Percobaan berikutnya ${e(icTime(row.next_attempt))}",
  "最近成功刷新": "Berhasil Segarkan Terakhir",
  "最近文件：${settings.webdav_backup_last_filename}": "Berkas terakhir: ${settings.webdav_backup_last_filename}",
  "最近转发历史": "Riwayat Penerusan Terbaru",
  "最近转发失败": "Kegagalan Penerusan Terbaru",
  "最近轮换": "Rotasi Terakhir",
  "最近邮件范围（分钟）": "Rentang Email Terbaru (Menit)",
  "有": "Ada",
  "有 ${Number(newCount)} 封新邮件已同步": "${Number(newCount)} email baru tersinkron",
  "有 ${selectedTagFilters.size}": "Ada ${selectedTagFilters.size}",
  "有效": "Valid",
  "有效期": "Masa Berlaku",
  "有效期至": "Berlaku Hingga",
  "有效期：${escapeHtml(formatEmailShareExpiry(share))}": "Masa berlaku: ${escapeHtml(formatEmailShareExpiry(share))}",
  "有：A、B + 无：C、D → (A OR B) AND !C AND !D": "Ada: A, B + Tanpa: C, D → (A OR B) AND !C AND !D",
  "有：A、B → 拥有 A 或 B 任一标签": "Ada: A, B → memiliki salah satu label A atau B",
  "服务可能已重启，请刷新并核对当前版本/镜像": "Layanan mungkin telah dimulai ulang, muat ulang halaman dan periksa versi saat ini",
  "未分组的邮箱": "Email Belum Dikelompokkan",
  "未命名分组": "Grup Tanpa Nama",
  "未命名附件": "Lampiran Tanpa Nama",
  "未执行": "Belum Dijalankan",
  "未找到匹配的临时邮箱": "Email sementara yang cocok tidak ditemukan",
  "未找到匹配邮箱": "Email yang cocok tidak ditemukan",
  "未找到可修改的账号": "Tidak ditemukan akun yang dapat diubah",
  "未找到可删除的账号": "Tidak ditemukan akun yang dapat dihapus",
  "未找到相关邮件": "Email terkait tidak ditemukan",
  "未找到邮件对象": "Objek email tidak ditemukan",
  "未授权": "Belum Diotorisasi",
  "未测试": "Belum Diuji",
  "未登录": "Belum Masuk",
  "未知": "Tak Diketahui",
  "未知到期时间纳入设置必须是 true 或 false": "Pengaturan penyertaan kedaluwarsa tak diketahui harus true atau false",
  "未知发件人": "Pengirim Tak Diketahui",
  "未知转发渠道": "Kanal penerusan tak dikenal",
  "未知错误": "Galat tak dikenal",
  "未能获取 Refresh Token": "Gagal mendapatkan Refresh Token",
  "未获取到目标版本": "Versi tujuan tidak ditemukan",
  "未设置": "Belum Diatur",
  "未设置（Graph 优先）": "Belum Diatur (Prioritas Graph)",
  "未读": "Belum Dibaca",
  "未返回可用用户名": "Tidak ada nama pengguna yang dikembalikan",
  "未选中账号，无法修改": "Belum memilih akun, tidak dapat mengubah",
  "未选择": "Belum dipilih",
  "未选择任何记录": "Belum ada data yang dipilih",
  "未选择标签": "Belum memilih label",
  "未选择账号": "Belum memilih akun",
  "未配置": "Belum Dikonfigurasi",
  "未配置 Cloudflare Worker 域名": "Domain Cloudflare Worker belum dikonfigurasi",
  "未配置 Cloudflare 管理密码": "Sandi admin Cloudflare belum dikonfigurasi",
  "未配置 Worker": "Worker belum dikonfigurasi",
  "未配置可用域名": "Belum ada domain yang dikonfigurasi",
  "未配置域名": "Domain belum dikonfigurasi",
  "未配置对外 API Key，请在系统设置中配置": "API Key eksternal belum diatur, silakan atur di Pengaturan Sistem",
  "本地主号已删除。": "Akun utama lokal dihapus.",
  "本地保留邮件已显示，后台同步进行中": "Email lokal ditampilkan, sinkronisasi latar sedang berjalan",
  "本地保留邮件已显示，正在后台同步远程邮件": "Email lokal ditampilkan, sedang menyinkronkan email jarak jauh di latar",
  "本地存储未启用": "Penyimpanan lokal belum diaktifkan",
  "本地状态已刷新。": "Status lokal disegarkan.",
  "本次六位验证码": "Kode Verifikasi 6 Digit",
  "本次共需处理 ${totalCount} 个账号${unknownText}${delayText}": "Total ${totalCount} akun akan diproses${unknownText}${delayText}",
  "本次没有需要处理的账号": "Tidak ada akun yang perlu diproses kali ini",
  "本次登录密码": "Sandi Masuk Kali Ini",
  "机器人 Webhook": "Webhook Bot",
  "机器人开启签名校验时填写，留空保留已保存密钥。测试消息使用当前表单，不会自动保存。": "Isi jika bot mengaktifkan verifikasi tanda tangan; kosongkan untuk mempertahankan kunci tersimpan. Pesan uji memakai formulir saat ini tanpa menyimpan otomatis.",
  "来信发件人": "Pengirim Email Masuk",
  "来源": "Sumber",
  "来源范围": "Cakupan Sumber",
  "来源（可多选）": "Sumber (Bisa pilih banyak)",
  "来源：${sourceLabel}": "Sumber: ${sourceLabel}",
  "查看历史": "Lihat Riwayat",
  "查看失败": "Lihat yang Gagal",
  "查看旧策略配置": "Lihat Konfigurasi Strategi Lama",
  "查看更新日志": "Lihat Log Perubahan",
  "查看每个来源和通知渠道的独立投递结果。": "Lihat hasil pengiriman terpisah untuk setiap sumber dan kanal notifikasi.",
  "查看邮件信息": "Lihat Info Email",
  "查看邮箱": "Lihat Email",
  "查询": "Cari",
  "标为非垃圾邮件": "Tandai Bukan Spam",
  "标准 IMAP": "IMAP Standar",
  "标签": "Label",
  "标签+": "Label+",
  "标签-": "Label-",
  "标签创建成功": "Label berhasil dibuat",
  "标签名称": "Nama Label",
  "标签名称不能为空": "Nama label wajib diisi",
  "标签名称已存在": "Nama label sudah ada",
  "标签已删除": "Label dihapus",
  "标签已成功移除": "Label berhasil dilepas",
  "样例：": "Contoh:",
  "格式：分 时 日 月 星期，例如": "Format: menit jam tanggal bulan hari, mis.",
  "格式：分 时 日 月 星期；计算下次执行时间时使用常规设置里的时区。": "Format: menit jam tanggal bulan hari; waktu eksekusi berikutnya dihitung menurut zona waktu di Pengaturan Umum.",
  "格式：每行一个邮箱地址。": "Format: satu alamat email per baris.",
  "格式：每行一个邮箱地址。手动导入不再支持 邮箱----JWT。": "Format: satu alamat email per baris. Impor manual tidak lagi mendukung email----JWT.",
  "格式：邮箱----IMAP密码。也支持兼容格式：邮箱----IMAP密码----imap_host----imap_port。": "Format: email----sandi_IMAP. Mendukung juga: email----sandi_IMAP----imap_host----imap_port.",
  "格式：邮箱----IMAP授权码/应用密码，每行一个。当前类型：${getProviderLabel(provider)}。": "Format: email----kode_IMAP/sandi_aplikasi, satu per baris. Jenis saat ini: ${getProviderLabel(provider)}.",
  "格式：邮箱----密码，每行一个。": "Format: email----sandi, satu akun per baris.",
  "检查中": "Memeriksa",
  "检查失败": "Pemeriksaan gagal",
  "检查更新超时": "Waktu memeriksa pembaruan habis",
  "检查账号信息中的": "Periksa apakah",
  "检查账号是否在 Microsoft 365 管理中心被禁用或相关权限是否被撤销。": "Periksa apakah akun dinonaktifkan di pusat admin Microsoft 365 atau izin terkait telah dicabut.",
  "正在上传测试文件...": "Mengunggah berkas uji...",
  "正在上传真实备份文件...": "Mengunggah berkas cadangan...",
  "正在下载": "Mengunduh",
  "正在下载附件...": "Mengunduh lampiran...",
  "正在准备${taskLabel}任务": "Menyiapkan tugas ${taskLabel}",
  "正在准备全量刷新任务": "Menyiapkan tugas segarkan penuh",
  "正在准备失败重试任务": "Menyiapkan tugas coba ulang yang gagal",
  "正在准备批量刷新任务": "Menyiapkan tugas segarkan massal",
  "正在创建授权任务...": "Membuat tugas otorisasi...",
  "正在删除...": "Menghapus...",
  "正在加载...": "Memuat...",
  "正在加载分享记录...": "Memuat data berbagi...",
  "正在加载原始邮件源码...": "Memuat sumber email mentah...",
  "正在加载皮肤列表...": "Memuat daftar tema...",
  "正在加载运行设置…": "Memuat pengaturan runtime…",
  "正在加载通知配置…": "Memuat konfigurasi notifikasi…",
  "正在加载邮件详情...": "Memuat detail email...",
  "正在启动 Windows 在线升级": "Memulai pembaruan daring Windows",
  "正在安装 Git 皮肤...": "Memasang tema Git...",
  "正在安装上传皮肤...": "Memasang tema unggahan...",
  "正在建立刷新连接": "Membuka koneksi penyegaran",
  "正在建立管理连接": "Membuka koneksi manajemen",
  "正在打包附件...": "Mengemas lampiran...",
  "正在执行全量刷新任务": "Menjalankan tugas segarkan penuh",
  "正在拉取地址列表...": "Mengambil daftar alamat...",
  "正在拉取完整的邮件内容及附件列表，请稍候。": "Sedang mengambil isi email lengkap dan daftar lampiran, harap tunggu.",
  "正在授权中，请等待当前任务完成": "Sedang mengotorisasi, tunggu hingga tugas saat ini selesai",
  "正在更新 Git 皮肤...": "Memperbarui tema Git...",
  "正在查找更新包": "Mencari paket pembaruan",
  "正在检查仓库版本...": "Memeriksa versi repositori...",
  "正在测试 Cloudflare 管理员 API 连接...": "Menguji koneksi API admin Cloudflare...",
  "正在清理普通邮箱本地缓存…": "Membersihkan cache lokal email reguler…",
  "正在移回收件箱...": "Memindahkan ke Kotak Masuk...",
  "正在自动刷新${getFolderDisplayName(folder)}...": "Menyegarkan otomatis ${getFolderDisplayName(folder)}...",
  "正在自动刷新全部邮件...": "Menyegarkan otomatis semua email...",
  "正在获取邮件...": "Mengambil email...",
  "正在解压": "Mengekstrak",
  "正在请求停止任务": "Meminta penghentian tugas",
  "正在重启": "Memulai ulang",
  "正在重试 ${accountEmail}": "Mencoba ulang ${accountEmail}",
  "正常": "Normal",
  "正文": "Isi Pesan",
  "此分享链接未允许访客执行操作": "Tautan berbagi ini tidak mengizinkan aksi pengunjung",
  "此提示每个新版本只会显示一次。": "Pemberitahuan ini hanya muncul sekali setiap versi baru.",
  "此邮箱分享已设置访问码，请向分享者获取后输入。": "Tautan berbagi email ini dilindungi kode akses; mintalah kepada pembagi lalu masukkan di bawah.",
  "此邮箱的通知设置": "Pengaturan notifikasi email ini",
  "步骤 1: 打开授权页面": "Langkah 1: Buka Halaman Otorisasi",
  "步骤 2: 粘贴授权后的回调 URL": "Langkah 2: Tempel URL Callback Otorisasi",
  "每 12 小时": "Setiap 12 jam",
  "每 3 天凌晨 2:00": "Setiap 3 hari pukul 02.00",
  "每周一凌晨 2:00": "Setiap Senin pukul 02.00",
  "每周一凌晨 4:00": "Setiap Senin pukul 04.00",
  "每天凌晨 2:00": "Setiap hari pukul 02.00",
  "每天凌晨 3:00": "Setiap hari pukul 03.00",
  "每天扫描进入到期窗口的账号；微软未轮换时，次日继续检查。": "Memindai akun yang memasuki masa kedaluwarsa setiap hari; jika Microsoft belum merotasi token, pemeriksaan dilanjutkan besok.",
  "每日检查周期，达到间隔后刷新全部 Outlook 账号。": "Memeriksa periode setiap hari dan menyegarkan semua akun Outlook saat interval tercapai.",
  "每日纳入到期时间未知的账号": "Sertakan akun dengan kedaluwarsa tak diketahui setiap hari",
  "每月 1 号 2:30": "Tanggal 1 tiap bulan pukul 02.30",
  "每月 1 号凌晨 2:00": "Tanggal 1 tiap bulan pukul 02.00",
  "每次 Cron 触发时刷新全部 Outlook 账号。": "Menyegarkan seluruh akun Outlook setiap kali jadwal Cron berjalan.",
  "每行一个关键词，留空不限": "Satu kata kunci per baris, kosongkan jika tanpa batas",
  "每行一个别名邮箱，例如\nalias1@example.com\nalias2@example.com": "Satu email alias per baris, mis.\nalias1@example.com\nalias2@example.com",
  "每行一个完整邮箱地址，留空不限": "Satu alamat email lengkap per baris, kosongkan jika tanpa batas",
  "每行一个邮箱地址": "Satu alamat email per baris",
  "每页 10": "10 / hal",
  "每页 100": "100 / hal",
  "每页 1000": "1000 / hal",
  "每页 10000": "10000 / hal",
  "每页 20": "20 / hal",
  "每页 200": "200 / hal",
  "每页 2000": "2000 / hal",
  "每页 50": "50 / hal",
  "每页 500": "500 / hal",
  "每页 5000": "5000 / hal",
  "每页数量": "Jumlah per Halaman",
  "永不过期": "Tidak Kedaluwarsa",
  "永不过期的链接会持续显示未来最新的 ${maxEmailCount || 'N'} 封邮件。": "Tautan tanpa kedaluwarsa akan terus menampilkan ${maxEmailCount || 'N'} email terbaru.",
  "永久删除": "Hapus Permanen",
  "永久删除后无法恢复。确认从 Apple 永久删除该已停用地址？": "Tidak dapat dipulihkan setelah dihapus permanen. Hapus permanen alamat nonaktif ini dari Apple?",
  "永久删除隐藏地址": "Hapus Permanen Alamat Tersembunyi",
  "永久有效": "Permanen",
  "没有匹配的来源，请调整筛选条件。": "Tidak ada sumber yang cocok, sesuaikan syarat filter.",
  "没有匹配的标签": "Tidak ada label yang cocok",
  "没有匹配的账号": "Tidak ada akun yang cocok",
  "没有匹配的项目。": "Tidak ada proyek yang cocok.",
  "没有可下载附件": "Tidak ada lampiran yang dapat diunduh",
  "没有可删除的临时邮箱": "Tidak ada email sementara yang dapat dihapus",
  "没有可刷新的账号": "Tidak ada akun yang dapat disegarkan",
  "没有可刷新的选中账号": "Tidak ada akun terpilih yang dapat disegarkan",
  "没有可用皮肤。": "Tidak ada tema yang tersedia.",
  "没有可领取的项目邮箱": "Tidak ada email proyek yang siap diambil",
  "没有新账号被导入（可能格式错误或已存在）": "Tidak ada akun baru yang diimpor (format salah atau sudah ada)",
  "没有新账号被添加（可能格式错误或已存在）": "Tidak ada akun baru yang ditambahkan (format salah atau sudah ada)",
  "没有更多邮件了": "Tidak ada email lagi",
  "没有符合条件的投递记录。可调整筛选条件，或等待新邮件投递。": "Tidak ada riwayat pengiriman yang cocok. Sesuaikan filter atau tunggu pengiriman email baru.",
  "没有符合条件的规则，请调整或清除筛选。": "Tidak ada aturan yang cocok, sesuaikan atau bersihkan filter.",
  "没有邮箱账号": "Tidak ada akun email",
  "没有需要处理的账号": "Tidak ada akun yang perlu diproses",
  "没有需要更新的设置": "Tidak ada pengaturan yang perlu diperbarui",
  "没有需要重试的失败账号": "Tidak ada akun gagal yang perlu dicoba ulang",
  "测试 WebDAV": "Uji WebDAV",
  "测试中...": "Menguji...",
  "测试只上传小文件，不需要输入登录密码。": "Pengujian hanya mengunggah berkas kecil dan tidak memerlukan sandi masuk.",
  "测试失败": "Uji gagal",
  "测试失败: ${error.message}": "Uji gagal: ${error.message}",
  "测试失败: {str(exc)}": "Uji gagal: {str(exc)}",
  "测试完成": "Uji selesai",
  "测试成功": "Uji berhasil",
  "测试数量": "Jumlah Uji",
  "测试消息已发送": "Pesan uji terkirim",
  "测试生成用户名": "Uji Buat Nama Pengguna",
  "测试连接": "Uji Koneksi",
  "测试连接失败": "Uji koneksi gagal",
  "浏览器到服务端": "Peramban ke Server",
  "添加": "Tambah",
  "添加分组": "Tambah Grup",
  "添加失败": "Gagal menambahkan",
  "添加失败:": "Gagal menambahkan:",
  "添加成功": "Berhasil ditambahkan",
  "添加新账号": "Tambah Akun Baru",
  "清理普通邮箱本地缓存": "Bersihkan Cache Lokal Email Reguler",
  "清理状态：${clearStatus.message || clearStatus.state || '普通邮箱本地缓存清理空闲'}": "Status Pembersihan: ${clearStatus.message || clearStatus.state || 'Menganggur'}",
  "清理状态：普通邮箱本地缓存清理空闲": "Status Pembersihan: Menganggur",
  "清空": "Kosongkan",
  "清空临时邮箱失败": "Gagal mengosongkan email sementara",
  "清空全部": "Kosongkan Semua",
  "清空失败": "Gagal mengosongkan",
  "清空已保存的 AI API Key": "Hapus AI API Key yang tersimpan",
  "清空搜索": "Bersihkan Pencarian",
  "清空表单": "Kosongkan Formulir",
  "清空选择": "Batal Pilih",
  "清空邮件": "Kosongkan Email",
  "清除已存密码": "Hapus sandi tersimpan",
  "清除已存接码 URL": "Hapus URL kode verifikasi tersimpan",
  "清除筛选": "Reset Filter",
  "渠道": "Kanal",
  "渠道列表": "Daftar Kanal",
  "渠道名称": "Nama Kanal",
  "渠道：${escapeHtml(getForwardingChannelLabel(log.channel))}": "Kanal: ${escapeHtml(getForwardingChannelLabel(log.channel))}",
  "渠道：${escapeHtml(log.channel || '-')}": "Kanal: ${escapeHtml(log.channel || '-')}",
  "点击\"打开\"按钮在浏览器中授权，或点击\"复制\"后手动粘贴到浏览器": "Klik tombol \"Buka\" untuk otorisasi di peramban, atau klik \"Salin\" lalu tempel manual di peramban",
  "点击\"获取邮件\"按钮获取当前渠道邮件": "Klik tombol \"Ambil Email\" untuk memuat email kanal saat ini",
  "点击\"获取邮件\"按钮获取邮件": "Klik tombol \"Ambil Email\" untuk memuat email",
  "点击“显示原始邮件”加载 MIME 源码。": "Klik \"Sumber Email\" untuk memuat kode MIME.",
  "点击下方按钮即可一键生成 GPTMail 临时邮箱": "Klik tombol di bawah untuk membuat email sementara GPTMail dengan sekali klik",
  "点击下方按钮生成": "Klik tombol di bawah untuk membuat",
  "点击复制": "Klik untuk menyalin",
  "点击复制邮箱": "Klik untuk menyalin email",
  "点击复制邮箱地址": "Klik untuk menyalin alamat email",
  "点击左侧列表中的邮件以在此处查看其详细内容和附件。": "Klik salah satu email di daftar kiri untuk melihat isi lengkap dan lampirannya di sini.",
  "点击显示": "Klik untuk tampilkan",
  "点击查看详情": "Klik untuk lihat detail",
  "点击账号「授权 / 重新授权」后，授权日志会显示在这里。": "Log otorisasi akan tampil di sini setelah mengeklik \"Otorisasi / Otorisasi Ulang\" pada akun.",
  "父分组": "Grup Induk",
  "父分组无效": "Grup induk tidak valid",
  "版本": "Versi",
  "版本信息": "Informasi Versi",
  "版本号已复制": "Nomor versi disalin",
  "版本更新": "Pembaruan Versi",
  "版本状态获取失败": "Gagal memuat status versi",
  "版本：${version}": "Versi: ${version}",
  "状态": "Status",
  "状态更新成功": "Status berhasil diperbarui",
  "状态码: ${escapeHtml(String(statusText))}": "Kode Status: ${escapeHtml(String(statusText))}",
  "独立清理本地保留的普通邮箱列表与正文缓存，不会修改上方开关。": "Hanya membersihkan cache daftar dan isi email reguler lokal tanpa mengubah sakelar di atas.",
  "生成中...": "Membuat...",
  "生成临时邮箱": "Buat Email Sementara",
  "生成临时邮箱失败": "Gagal membuat email sementara",
  "生成临时邮箱失败，请稍后重试": "Gagal membuat email sementara, coba lagi nanti",
  "生成并保留地址": "Buat & Simpan Alamat",
  "生成方式": "Metode Pembuatan",
  "用于临时邮箱功能，可从": "Digunakan untuk fitur email sementara, dapat diperoleh dari",
  "用于对外 API 认证，调用时在 Header 中传递": "Digunakan untuk autentikasi API eksternal, kirimkan pada Header",
  "用于接入自部署或私有能力的 DuckMail 服务。": "Untuk menghubungkan layanan DuckMail mandiri (self-hosted) atau privat.",
  "用于普通 Outlook/IMAP 邮箱读取邮件列表；邮箱较大或 Gmail 响应较慢时可适当调大。": "Batas waktu baca daftar email Outlook/IMAP reguler; naikkan bila kotak surat besar atau respons lambat.",
  "用于登录当前系统。修改成功后，其他已登录设备/会话需要重新登录。": "Digunakan untuk masuk ke sistem ini. Setelah diubah, perangkat/sesi lain harus masuk ulang.",
  "用于登录邮箱，请务必牢记密码。邮件保存 3 天，账号不会自动删除": "Digunakan untuk masuk ke email, harap ingat sandi. Email disimpan 3 hari, akun tidak dihapus otomatis",
  "用于获取私有域名，可从": "Digunakan untuk mengakses domain privat, dapat diperoleh dari",
  "用于配置 GPTMail 临时邮箱能力所需的 API Key。": "API Key untuk layanan email sementara GPTMail.",
  "用户名": "Nama Pengguna",
  "用户名不能重复": "Nama pengguna tidak boleh duplikat",
  "用户名列表": "Daftar Nama Pengguna",
  "用户名列表格式无效": "Format daftar nama pengguna tidak valid",
  "用户名数量必须与创建数量一致": "Jumlah nama pengguna harus sesuai dengan jumlah pembuatan",
  "用户名数量必须等于 {expected_count} 个": "Jumlah nama pengguna harus sama dengan {expected_count}",
  "用户名生成提示词模板": "Templat Prompt Pembuatan Nama Pengguna",
  "用户名至少 3 个字符": "Nama pengguna minimal 3 karakter",
  "用户名至少 3 个字符，或留空随机生成": "Nama pengguna minimal 3 karakter, atau kosongkan untuk acak",
  "留空不改": "Kosongkan jika tidak diubah",
  "留空使用已保存密码": "Kosongkan untuk memakai sandi tersimpan",
  "留空保留已保存的 Key": "Kosongkan untuk mempertahankan Key tersimpan",
  "留空保留已存值；勾选清除才删除。Apple 登录密码与 IMAP App 专用密码不同。": "Kosongkan untuk mempertahankan nilai; centang hapus untuk menghapus. Sandi masuk Apple berbeda dengan Sandi Khusus Aplikasi IMAP.",
  "留空则无需访问码": "Kosongkan jika tanpa kode akses",
  "留空查看全部": "Kosongkan untuk lihat semua",
  "留空继承分组代理；填写": "Kosongkan untuk mewarisi proksi grup; isi",
  "登 录": "Masuk",
  "登录": "Masuk",
  "登录 - Outlook 邮件管理": "Masuk · Birrulabs Mail",
  "登录中...": "Sedang masuk...",
  "登录处理失败: {str(e)}": "Gagal memproses login: {str(e)}",
  "登录失败": "Gagal masuk",
  "登录失败次数过多，请在 {remaining_time} 秒后重试": "Terlalu banyak percobaan masuk gagal, coba lagi dalam {remaining_time} detik",
  "登录密码": "Sandi Masuk",
  "登录密码、对外 API Key、分享链接域名、时区、邮件获取超时与列表展示": "Sandi masuk, API Key eksternal, domain tautan berbagi, zona waktu, batas waktu email, dan tampilan daftar",
  "登录密码已更新，其他已登录设备需要重新登录": "Sandi masuk diperbarui, perangkat lain harus masuk ulang",
  "登录密码错误": "Sandi masuk salah",
  "登录成功": "Berhasil masuk",
  "登录有效期": "Masa Aktif Sesi",
  "登录有效期无效": "Masa aktif sesi tidak valid",
  "登录通道": "Jalur Masuk",
  "皮肤 ID 无效": "ID tema tidak valid",
  "皮肤列表加载失败。": "Gagal memuat daftar tema.",
  "皮肤已删除": "Tema dihapus",
  "皮肤已启用": "Tema diaktifkan",
  "皮肤已安装": "Tema terpasang",
  "目标分组": "Grup Tujuan",
  "目标分组不存在": "Grup tujuan tidak ditemukan",
  "目标版本 ${state.target_version}": "Versi Tujuan ${state.target_version}",
  "直接保存（自动换取）": "Simpan Langsung (Tukar Otomatis)",
  "直连": "Langsung",
  "确定": "OK",
  "确定删除选中的 ${ids.length} 条转发规则？\n\n只删除所选规则，来源将使用上层配置；删除默认规则后默认不通知。": "Yakin ingin menghapus ${ids.length} aturan penerusan terpilih?\n\nHanya aturan terpilih yang dihapus dan sumber akan memakai konfigurasi induk; jika aturan bawaan dihapus maka notifikasi bawaan mati.",
  "确定删除项目「${projectKey}」吗？删除后项目的邮箱池关联将被移除，但不会删除邮箱账号本身；有邮箱正在领取中时无法删除。": "Yakin ingin menghapus proyek \"${projectKey}\"? Relasi pool email proyek akan dihapus tanpa menghapus akun email itu sendiri; proyek tidak dapat dihapus jika ada email yang sedang diambil.",
  "确定将所选 ${accountIds.length} 个 Outlook 账号加入自动授权队列吗？": "Yakin ingin memasukkan ${accountIds.length} akun Outlook terpilih ke antrean otorisasi otomatis?",
  "确定按当前授权模式串行授权所选 ${queue.length} 个账号吗？": "Yakin ingin mengotorisasi ${queue.length} akun terpilih secara serial dengan mode otorisasi saat ini?",
  "确定要${actionLabel}所选 ${accountIds.length} 个账号吗？已处于目标状态的账号会自动跳过。${hint}": "Yakin ingin ${actionLabel} ${accountIds.length} akun terpilih? Akun yang sudah berada pada status tujuan akan dilewati.${hint}",
  "确定要为所选 ${accountIds.length} 个邮箱${actionLabel}吗？": "Yakin ingin ${actionLabel} untuk ${accountIds.length} email terpilih?",
  "确定要为所选 ${accountIds.length} 个邮箱${actionLabel}吗？其中 ${skippedCount} 个${skippedLabel}账号会自动跳过。": "Yakin ingin ${actionLabel} untuk ${accountIds.length} email terpilih? ${skippedCount} akun (${skippedLabel}) akan dilewati otomatis.",
  "确定要为所选 ${accountIds.length} 个邮箱设置账号代理吗？": "Yakin ingin mengatur proksi akun untuk ${accountIds.length} email terpilih?",
  "确定要从该邮箱移除标签 \"${tagName}\" 吗？": "Yakin ingin melepas label \"${tagName}\" dari email ini?",
  "确定要删除临时邮箱 ${email} 吗？\n该邮箱的所有邮件也将被删除。": "Yakin ingin menghapus email sementara ${email}?\nSeluruh pesan pada email tersebut juga akan dihapus.",
  "确定要删除所选 ${accountIds.length} 个${resourceLabel}吗？此操作不可恢复。": "Yakin ingin menghapus ${accountIds.length} ${resourceLabel} terpilih? Tindakan ini tidak dapat dibatalkan.",
  "确定要删除所选 ${accountIds.length} 个上传账号吗？此操作不可恢复。": "Yakin ingin menghapus ${accountIds.length} akun unggahan terpilih? Tindakan ini tidak dapat dibatalkan.",
  "确定要删除该分组吗？分组下的邮箱将移至默认分组。": "Yakin ingin menghapus grup ini? Email di dalamnya akan dipindahkan ke Grup Bawaan.",
  "确定要删除账号 ${email || ''} 吗？此操作不可恢复。": "Yakin ingin menghapus akun ${email || ''}? Tindakan ini tidak dapat dibatalkan.",
  "确定要删除账号 ${email} 吗？": "Yakin ingin menghapus akun ${email}?",
  "确定要删除这个 Cloudflare 渠道吗？": "Yakin ingin menghapus kanal Cloudflare ini?",
  "确定要删除这个分享链接吗？删除后链接将永久失效且不可恢复。": "Yakin ingin menghapus tautan berbagi ini? Tautan akan tidak berlaku secara permanen.",
  "确定要删除这个标签吗？": "Yakin ingin menghapus label ini?",
  "确定要删除这个自定义皮肤吗？": "Yakin ingin menghapus tema kustom ini?",
  "确定要删除选中的 ${accountIds.length} 个账号吗？此操作不可恢复。": "Yakin ingin menghapus ${accountIds.length} akun terpilih? Tindakan ini tidak dapat dibatalkan.",
  "确定要删除选中的 ${ids.length} 个分享链接吗？删除后链接将永久失效且不可恢复。": "Yakin ingin menghapus ${ids.length} tautan berbagi terpilih? Tautan akan tidak berlaku secara permanen.",
  "确定要刷新所有账号的 Token 吗？": "Yakin ingin menyegarkan Token semua akun?",
  "确定要刷新所选 ${accountIds.length} 个邮箱的 Token 吗？": "Yakin ingin menyegarkan Token untuk ${accountIds.length} email terpilih?",
  "确定要刷新选中的 ${accountIds.length} 个账号 Token 吗？": "Yakin ingin menyegarkan Token untuk ${accountIds.length} akun terpilih?",
  "确定要取消这个分享链接吗？": "Yakin ingin membatalkan tautan berbagi ini?",
  "确定要取消选中的 ${ids.length} 个分享链接吗？": "Yakin ingin membatalkan ${ids.length} tautan berbagi terpilih?",
  "确定要回退 ${currentForwardingLogAccountEmail || '该账号'} 的转发游标，并立即重扫最近邮件吗？\n\n已成功转发过的邮件仍会因为去重记录被跳过。": "Yakin ingin memundurkan kursor penerusan ${currentForwardingLogAccountEmail || 'akun ini'} dan segera memindai ulang email terbaru?\n\nEmail yang sudah berhasil diteruskan tetap dilewati.",
  "确定要永久删除这封邮件吗？此操作不可恢复！": "Yakin ingin menghapus permanen email ini? Tindakan ini tidak dapat dibatalkan!",
  "确定要永久删除选中的 ${selectedEmailIds.size} 封邮件吗？此操作不可恢复！": "Yakin ingin menghapus permanen ${selectedEmailIds.size} email terpilih? Tindakan ini tidak dapat dibatalkan!",
  "确定要清理普通邮箱本地缓存吗？这只会删除本机 SQLite 中保留的普通邮箱列表和正文缓存，不会关闭本地保留开关。": "Yakin ingin membersihkan cache lokal email reguler? Hanya cache daftar dan isi email di SQLite lokal yang dihapus, tanpa mematikan sakelar penyimpanan lokal.",
  "确定要清空临时邮箱 ${email} 的所有邮件吗？": "Yakin ingin mengosongkan semua pesan di email sementara ${email}?",
  "确定要清空所选 ${accountIds.length} 个邮箱的账号代理，并改为继承分组代理吗？": "Yakin ingin menghapus proksi akun pada ${accountIds.length} email terpilih dan beralih mewarisi proksi grup?",
  "确定要退出登录吗？": "Yakin ingin keluar?",
  "确认": "Konfirmasi",
  "确认${actionLabel}": "Konfirmasi ${actionLabel}",
  "确认关闭并清理": "Matikan & Bersihkan",
  "确认删除": "Hapus",
  "确认删除本地主号？仅清理本地凭据和托管映射，Apple 地址与收信账号保留。": "Hapus akun utama lokal? Hanya menghapus kredensial dan pemetaan lokal; alamat Apple serta akun penerima tetap aman.",
  "确认刷新": "Segarkan",
  "确认加入": "Masukkan",
  "确认取消": "Batalkan",
  "确认启用": "Aktifkan",
  "确认回退": "Mundurkan",
  "确认导出": "Ekspor",
  "确认开启": "Aktifkan",
  "确认操作": "Konfirmasi Tindakan",
  "确认清理": "Bersihkan",
  "确认清空": "Kosongkan",
  "确认移动": "Pindahkan",
  "确认移除": "Lepas",
  "确认设置": "Simpan",
  "确认退出": "Keluar",
  "确认退出 Apple 会话？": "Yakin ingin keluar dari sesi Apple?",
  "示例：\nuser1@gptmail.com\nuser2@gptmail.com": "Contoh:\nuser1@gptmail.com\nuser2@gptmail.com",
  "示例：\nuser@duck.com----mypassword\nuser2@duck.com----password2": "Contoh:\nuser@duck.com----mypassword\nuser2@duck.com----password2",
  "示例：\nuser@example.com\nuser2@example.com": "Contoh:\nuser@example.com\nuser2@example.com",
  "示例：\nuser@example.com----app-password\nuser@example.com----app-password----${host}----${port}": "Contoh:\nuser@example.com----app-password\nuser@example.com----app-password----${host}----${port}",
  "示例：\nuser@gmail.com----app-password\nuser2@qq.com----imap-auth-code": "Contoh:\nuser@gmail.com----app-password\nuser2@qq.com----imap-auth-code",
  "示例：\nuser@outlook.com----password123----24d9a0ed-8787-4584-883c-2fd79308940a----0.AXEA...\nuser@outlook.com----password123----0.AXEA...----24d9a0ed-8787-4584-883c-2fd79308940a": "Contoh:\nuser@outlook.com----password123----24d9a0ed-8787-4584-883c-2fd79308940a----0.AXEA...\nuser@outlook.com----password123----0.AXEA...----24d9a0ed-8787-4584-883c-2fd79308940a",
  "秒": "detik",
  "移动": "Pindah",
  "移动分组失败": "Gagal memindahkan grup",
  "移动到分组": "Pindahkan ke Grup",
  "移动后层级深度将超过 3 级": "Kedalaman hierarki melebihi 3 tingkat setelah dipindahkan",
  "移动失败:": "Gagal memindahkan:",
  "移除已保存的签名密钥（测试时也不使用签名）": "Hapus kunci tanda tangan tersimpan (tidak dipakai saat uji)",
  "移除标签": "Lepas Label",
  "移除标签失败": "Gagal melepas label",
  "移除标签失败:": "Gagal melepas label:",
  "空闲": "Menganggur",
  "立即升级": "Perbarui Sekarang",
  "立即检查": "Periksa Sekarang",
  "立即添加": "Tambahkan Sekarang",
  "端口": "Port",
  "第": "Hal",
  "第 ${index} 个": "Ke-${index}",
  "第 ${position} 位": "Posisi ke-${position}",
  "第 ${startItem}-${endItem} 项 / 共 ${refreshModalState.total} 项": "Item ${startItem}–${endItem} dari ${refreshModalState.total}",
  "第 ${uploadAccountsState.page} / ${uploadAccountsState.totalPages} 页": "Hal ${uploadAccountsState.page} / ${uploadAccountsState.totalPages}",
  "第 1 / 1 页": "Hal 1 / 1",
  "第 {index + 1} 个用户名格式无效": "Format nama pengguna ke-{index + 1} tidak valid",
  "等待 ${waitSeconds} 秒后继续": "Menunggu ${waitSeconds} detik sebelum lanjut",
  "等待下一轮刷新": "Menunggu putaran penyegaran berikutnya",
  "等待应用重启": "Menunggu aplikasi dimulai ulang",
  "等待开始": "Menunggu mulai",
  "等待访问码": "Menunggu kode akses",
  "等待重试": "Menunggu coba ulang",
  "等待验证码": "Menunggu kode verifikasi",
  "筛选来源": "Filter Sumber",
  "筛选范围": "Cakupan Filter",
  "筛选转发规则": "Filter Aturan Penerusan",
  "签名密钥": "Kunci Tanda Tangan",
  "签名密钥（可选）": "Kunci Tanda Tangan (Opsional)",
  "管理员密码": "Sandi Admin",
  "管理员密码为空": "Sandi admin kosong",
  "管理员密码未配置": "Sandi admin belum dikonfigurasi",
  "管理员密码解密失败": "Gagal mendekripsi sandi admin",
  "管理标签": "Kelola Label",
  "管理连接": "Koneksi Manajemen",
  "管理连接可用": "Koneksi manajemen aktif",
  "管理连接状态已更新。": "Status koneksi manajemen diperbarui.",
  "管理通知渠道与来源规则，查看每封邮件的投递结果。": "Kelola kanal notifikasi & aturan sumber, serta pantau hasil pengiriman tiap email.",
  "类型: ${escapeHtml(String(typeText))}": "Jenis: ${escapeHtml(String(typeText))}",
  "精确匹配任一发件邮箱，忽略大小写。与关键词同时填写时，两项都须命中；SMTP 发件地址仍使用渠道配置。": "Cocok persis dengan salah satu email pengirim (abaikan huruf besar/kecil). Bila diisi bersama kata kunci, keduanya harus terpenuhi; pengirim SMTP tetap mengikuti kanal.",
  "系统常规设置": "Pengaturan Umum Sistem",
  "系统级皮肤、上传包与 Git 来源": "Tema sistem, unggah paket, dan sumber Git",
  "系统配置错误": "Kesalahan konfigurasi sistem",
  "累计成功 ${successCount}，失败 ${failedCount}": "Total berhasil ${successCount}, gagal ${failedCount}",
  "绑定标签": "Pasang Label",
  "统一管理登录密码、对外 API Key、时区、邮件获取超时和列表展示规则。": "Kelola terpusat sandi masuk, API Key eksternal, zona waktu, batas waktu pengambilan email, dan aturan tampilan daftar.",
  "编辑": "Edit",
  "编辑分组": "Edit Grup",
  "编辑已有渠道时留空表示保留原密码。": "Kosongkan saat mengedit kanal untuk mempertahankan sandi lama.",
  "编辑账号": "Edit Akun",
  "编辑转发规则": "Edit Aturan Penerusan",
  "编辑邮箱账号": "Edit Akun Email",
  "缺少 API Key，请通过 Header X-API-Key 或查询参数 api_key 提供": "API Key tidak ada, kirim melalui Header X-API-Key atau parameter api_key",
  "缺少 account_id": "account_id tidak ada",
  "缺少 account_id 或 claim_token": "account_id atau claim_token tidak ada",
  "缺少 account_ids 或全部无效": "account_ids tidak ada atau semuanya tidak valid",
  "缺少 allow_actions 参数": "Parameter allow_actions tidak ada",
  "缺少 email 参数": "Parameter email tidak ada",
  "缺少要移动的邮件": "Tidak ada email untuk dipindahkan",
  "缺少转发状态参数": "Parameter status penerusan tidak ada",
  "缺少邮箱账号": "Akun email tidak ada",
  "网络连接失败：浏览器无法连接邮件接口，请检查当前网络、代理和服务是否正常": "Koneksi jaringan gagal: peramban tidak dapat menghubungi antarmuka email, periksa jaringan, proksi, dan layanan",
  "网络连接失败：请检查 DNS、防火墙、代理和邮件服务地址": "Koneksi jaringan gagal: periksa DNS, firewall, proksi, dan alamat layanan email",
  "网络连接超时：请检查网络、代理和邮件服务地址": "Waktu koneksi habis: periksa jaringan, proksi, dan alamat layanan email",
  "网络连接超时：邮件服务未在规定时间内响应，请检查网络、代理和服务地址": "Waktu koneksi habis: layanan email tidak merespons tepat waktu, periksa jaringan, proksi, dan alamat layanan",
  "网络错误": "Galat jaringan",
  "网络错误，请重试": "Galat jaringan, silakan coba lagi",
  "耗时:": "Durasi:",
  "自动从所选 Cloudflare 渠道拉取邮箱地址并导入，不拉取 JWT。": "Mengambil dan mengimpor alamat email otomatis dari kanal Cloudflare terpilih tanpa mengambil JWT.",
  "自动使用上层配置": "Ikuti Konfigurasi Induk",
  "自动刷新模式": "Mode Penyegaran Otomatis",
  "自动拉取邮箱导入": "Tarik & Impor Otomatis",
  "自动模式会按配置、只读、.default 顺序回退，并记住最近一次成功的 scope 加速后续请求。": "Mode otomatis mencoba berurutan: konfigurasi → baca saja → .default, lalu mengingat scope terakhir yang berhasil.",
  "自动重登仍开启，退出后将重新登录。确认退出当前会话？": "Masuk ulang otomatis masih aktif, sistem akan masuk kembali setelah keluar. Yakin keluar dari sesi ini?",
  "自动重登凭据": "Kredensial Masuk Ulang Otomatis",
  "自动（依次回退并记住成功项）": "Otomatis (Mundur Berurutan & Ingat yang Berhasil)",
  "自定义": "Kustom",
  "自定义 IMAP": "IMAP Kustom",
  "自定义 IMAP 必须填写服务器地址": "Alamat server wajib diisi untuk IMAP kustom",
  "自定义 scope，例如 https://graph.microsoft.com/Mail.Read offline_access": "Scope kustom, mis. https://graph.microsoft.com/Mail.Read offline_access",
  "自定义…": "Kustom…",
  "自定义分钟数": "Menit Kustom",
  "自定义排序已保存": "Urutan kustom disimpan",
  "自定义模式下，请手动填写 SMTP 主机、端口和连接方式。": "Pada mode kustom, isi manual host SMTP, port, dan jenis koneksi.",
  "自定义皮肤仅加载 manifest 指定的 CSS 和可选预览图；系统不会执行皮肤包内脚本或安装命令。": "Tema kustom hanya memuat CSS dan gambar pratinjau pada manifest; sistem tidak menjalankan skrip atau perintah di dalam paket.",
  "自定义颜色": "Warna Kustom",
  "自部署 DuckMail 实例的 API 地址，留空时默认使用官方地址。": "URL API instance DuckMail mandiri; kosongkan untuk memakai alamat resmi.",
  "自部署实例地址与私有域名 API Key": "URL instance mandiri & API Key domain privat",
  "至少需要填写 SMTP 用户名或发件人邮箱之一": "Isi setidaknya nama pengguna SMTP atau email pengirim",
  "获取 Access Token 失败": "Gagal mengambil Access Token",
  "获取 Cloudflare 全局邮件失败": "Gagal mengambil email global Cloudflare",
  "获取 Cloudflare 地址列表失败": "Gagal mengambil daftar alamat Cloudflare",
  "获取 DuckMail 邮件失败": "Gagal mengambil email DuckMail",
  "获取。": ".",
  "获取令牌失败: {sanitize_error_details(error_msg)}": "Gagal mengambil token: {sanitize_error_details(error_msg)}",
  "获取原始邮件失败": "Gagal mengambil email mentah",
  "获取授权链接失败": "Gagal mengambil tautan otorisasi",
  "获取邮件": "Ambil Email",
  "获取邮件失败": "Gagal mengambil email",
  "获取邮件失败，": "Gagal mengambil email, ",
  "获取邮件失败，以下是详细错误信息：": "Gagal mengambil email. Berikut rincian galatnya:",
  "获取邮件失败：${msg}": "Gagal mengambil email: ${msg}",
  "获取邮件详情失败": "Gagal mengambil detail email",
  "获取邮件超时，请检查网络、代理或账号配置后重试": "Waktu mengambil email habis, periksa jaringan, proksi, atau konfigurasi akun lalu coba lagi",
  "获取附件列表失败": "Gagal mengambil daftar lampiran",
  "表示显式直连。": "berarti koneksi langsung secara eksplisit.",
  "表示显式直连；留空表示不启用第二级回退。": "berarti koneksi langsung; kosongkan untuk menonaktifkan cadangan tingkat ke-2.",
  "表示每天凌晨 2:00。": "berarti setiap hari pukul 02.00.",
  "表示该账号直连。支持": "berarti akun terhubung langsung. Mendukung",
  "表达式无效": "Ekspresi tidak valid",
  "规则支持编辑；勾选同一来源范围可批量修改。删除后使用上层配置，关闭通知可在编辑中设置。": "Aturan dapat diedit; centang cakupan sumber yang sama untuk ubah massal. Bila dihapus akan mengikuti konfigurasi induk.",
  "解析刷新日志失败:": "Gagal mengurai log penyegaran:",
  "触发中...": "Memicu...",
  "触发转发检查失败": "Gagal memicu pemeriksaan penerusan",
  "触发转发检查失败: {str(exc)}": "Gagal memicu pemeriksaan penerusan: {str(exc)}",
  "计算下次执行时间": "Hitung Waktu Eksekusi Berikutnya",
  "认证信息": "Informasi Autentikasi",
  "设为已读": "Tandai Dibaca",
  "设为已读${unreadSelectedCount !== selectedEmails.length ? ` (${unreadSelectedCount})` : ''}": "Tandai Dibaca${unreadSelectedCount !== selectedEmails.length ? ` (${unreadSelectedCount})` : ''}",
  "设为已读失败": "Gagal menandai dibaca",
  "设为已读失败，请检查网络后重试": "Gagal menandai dibaca, periksa jaringan lalu coba lagi",
  "设为默认渠道": "Jadikan Kanal Bawaan",
  "设置": "Pengaturan",
  "设置中...": "Mengatur...",
  "设置导航": "Navigasi Pengaturan",
  "设置已保存，但列表刷新失败，请刷新页面": "Pengaturan disimpan, tetapi gagal memuat ulang daftar; segarkan halaman",
  "设置已保存，但启动普通邮箱本地缓存清理失败": "Pengaturan disimpan, tetapi gagal memulai pembersihan cache lokal",
  "设置未能保存，只在当前页面生效": "Pengaturan gagal disimpan, hanya berlaku di halaman saat ini",
  "设置账号代理": "Atur Proksi Akun",
  "访问码": "Kode Akses",
  "访问码尝试次数过多，请稍后重试": "Terlalu banyak percobaan kode akses, coba lagi nanti",
  "访问码须为 4–32 位英文字母或数字": "Kode akses harus 4–32 huruf Latin atau angka",
  "访问码（可选）": "Kode Akses (Opsional)",
  "访问码：${escapeHtml(accessCode)}（请保存，关闭后无法再次查看）": "Kode Akses: ${escapeHtml(accessCode)} (simpan sekarang, tidak dapat dilihat lagi setelah ditutup)",
  "话题 ID（可选）": "ID Topik (Opsional)",
  "该主号接码 URL": "URL Kode Verifikasi Akun Utama",
  "该分享链接可能已过期、被撤销，或者此邮箱账号已失效。请联系邮箱所有者重新获取分享链接。": "Tautan berbagi ini mungkin sudah kedaluwarsa, dicabut, atau akun email tidak lagi aktif. Hubungi pemilik email untuk meminta tautan baru.",
  "该分组下有 ${childCount} 个子分组，删除后子分组将一并删除，所有邮箱将移至默认分组": "Grup ini memiliki ${childCount} subgrup; jika dihapus seluruh subgrup ikut terhapus dan semua email dipindahkan ke Grup Bawaan",
  "该分组下没有临时邮箱": "Tidak ada email sementara di grup ini",
  "该分组下没有邮箱账号": "Tidak ada akun email di grup ini",
  "该分组暂无邮箱": "Belum ada email di grup ini",
  "该账号": "akun ini",
  "该账号暂无失败转发日志": "Belum ada log gagal penerusan untuk akun ini",
  "该账号暂无转发日志": "Belum ada log penerusan untuk akun ini",
  "该邮箱已存在": "Email ini sudah ada",
  "请从左侧选择一个分组": "Pilih grup di panel kiri",
  "请从左侧选择一个邮箱账号": "Pilih akun email di panel kiri",
  "请先保存分组，再设置通知": "Simpan grup terlebih dahulu sebelum mengatur notifikasi",
  "请先保存或选择主号": "Simpan atau pilih akun utama terlebih dahulu",
  "请先在设置中配置 Cloudflare 渠道": "Konfigurasikan kanal Cloudflare di Pengaturan terlebih dahulu",
  "请先在设置中配置 Cloudflare 邮箱域名": "Konfigurasikan domain email Cloudflare di Pengaturan terlebih dahulu",
  "请先填写 SMTP 主机": "Isi host SMTP terlebih dahulu",
  "请先填写 SMTP 转发到邮箱": "Isi email tujuan penerusan SMTP terlebih dahulu",
  "请先填写 Telegram Bot Token": "Isi Telegram Bot Token terlebih dahulu",
  "请先填写 Telegram Chat ID": "Isi Telegram Chat ID terlebih dahulu",
  "请先填写 WebDAV 目录 URL": "Isi URL direktori WebDAV terlebih dahulu",
  "请先填写企业微信 Webhook 地址": "Isi URL Webhook WeCom terlebih dahulu",
  "请先填写飞书 Webhook 地址": "Isi URL Webhook Feishu terlebih dahulu",
  "请先完成当前编辑": "Selesaikan pengeditan saat ini terlebih dahulu",
  "请先新建通知渠道。": "Buat kanal notifikasi terlebih dahulu.",
  "请先登录": "Silakan masuk terlebih dahulu",
  "请先粘贴授权后的完整 URL": "Tempel URL lengkap hasil otorisasi terlebih dahulu",
  "请先选择 Cloudflare 渠道": "Pilih kanal Cloudflare terlebih dahulu",
  "请先选择一个邮箱账号": "Pilih akun email terlebih dahulu",
  "请先选择一封邮件": "Pilih satu email terlebih dahulu",
  "请先选择或配置 Cloudflare 渠道": "Pilih atau atur kanal Cloudflare terlebih dahulu",
  "请先选择渠道": "Pilih kanal terlebih dahulu",
  "请先选择要${actionLabel}的邮箱": "Pilih email yang ingin di-${actionLabel} terlebih dahulu",
  "请先选择要删除的临时邮箱": "Pilih email sementara yang akan dihapus",
  "请先选择要删除的账号": "Pilih akun yang akan dihapus",
  "请先选择要删除的邮箱": "Pilih email yang akan dihapus",
  "请先选择要刷新的账号": "Pilih akun yang akan disegarkan",
  "请先选择要刷新的邮箱": "Pilih email yang akan disegarkan",
  "请先选择要复制的邮箱": "Pilih email yang akan disalin",
  "请先选择要导出的账号": "Pilih akun yang akan diekspor",
  "请先选择要导出的邮箱": "Pilih email yang akan diekspor",
  "请先选择要授权的账号": "Pilih akun yang akan diotorisasi",
  "请先选择要操作的账号": "Pilih akun yang akan diproses",
  "请先选择要测试的渠道": "Pilih kanal yang akan diuji",
  "请先选择要移动的邮箱": "Pilih email yang akan dipindahkan",
  "请先选择要设置代理的邮箱": "Pilih email yang akan diatur proksinya",
  "请先配置 Cloudflare 渠道": "Konfigurasikan kanal Cloudflare terlebih dahulu",
  "请勾选至少一个需要修改的字段": "Centang setidaknya satu kolom yang ingin diubah",
  "请填写有效的收件人邮箱地址": "Masukkan alamat email penerima yang valid",
  "请填写渠道名称和 Worker 域名": "Isi nama kanal dan domain Worker",
  "请填写项目 Key": "Isi Key proyek",
  "请尝试修改您的搜索关键词": "Coba ubah kata kunci pencarian Anda",
  "请检查 IMAP 主机、端口和网络连通性": "Periksa host IMAP, port, dan koneksi jaringan",
  "请检查邮箱密码或授权码": "Periksa sandi email atau kode otorisasi",
  "请检查邮箱服务端的实际文件夹名称": "Periksa nama folder sebenarnya di server email",
  "请求体必须为 JSON 对象": "Isi permintaan harus berupa objek JSON",
  "请求体需包含 accounts 字段（多行字符串或字符串数组）": "Isi permintaan harus memuat kolom accounts (teks multibaris atau array string)",
  "请求体需包含 email/password 或非空 accounts 数组": "Isi permintaan harus memuat email/password atau array accounts yang tidak kosong",
  "请求失败": "Permintaan gagal",
  "请求失败: {sanitize_error_details(str(e))}": "Permintaan gagal: {sanitize_error_details(str(e))}",
  "请求失败，请稍后重试": "Permintaan gagal, coba lagi nanti",
  "请求异常: {str(e)}": "Kesalahan permintaan: {str(e)}",
  "请求格式错误": "Format permintaan salah",
  "请求超时，请稍后重试": "Waktu permintaan habis, coba lagi nanti",
  "请确认当前账号邮箱，并粘贴授权后的回调 URL。系统会保存新授权并自动执行一次 Token 刷新验证。": "Pastikan email akun saat ini sudah benar, lalu tempel URL callback setelah otorisasi. Sistem akan menyimpan otorisasi baru dan otomatis memverifikasi penyegaran Token.",
  "请至少填写 SMTP 用户名或发件人邮箱": "Isi setidaknya nama pengguna SMTP atau email pengirim",
  "请至少填写一个收件人": "Isi setidaknya satu penerima",
  "请至少选择一个来源": "Pilih setidaknya satu sumber",
  "请至少选择一条转发规则": "Pilih setidaknya satu aturan penerusan",
  "请输入 Cron 表达式": "Masukkan ekspresi Cron",
  "请输入 Git 仓库地址": "Masukkan URL repositori Git",
  "请输入 WebDAV 备份 Cron 表达式": "Masukkan ekspresi Cron cadangan WebDAV",
  "请输入分组名称": "Masukkan nama grup",
  "请输入密码": "Masukkan sandi",
  "请输入密码登录系统": "Masukkan sandi untuk masuk ke sistem",
  "请输入有效的十六进制颜色（如 #FF5500）": "Masukkan kode warna hex yang valid (mis. #FF5500)",
  "请输入标签名称": "Masukkan nama label",
  "请输入用户名和域名": "Masukkan nama pengguna dan domain",
  "请输入用户名（至少 3 个字符）": "Masukkan nama pengguna (minimal 3 karakter)",
  "请输入登录密码以确认导出操作": "Masukkan sandi masuk untuk mengonfirmasi ekspor",
  "请输入登录密码（至少 6 个字符）": "Masukkan sandi masuk (minimal 6 karakter)",
  "请输入要导入的临时邮箱": "Masukkan email sementara yang akan diimpor",
  "请输入访问码": "Masukkan kode akses",
  "请输入账号信息": "Masukkan informasi akun",
  "请输入邮箱": "Masukkan email",
  "请输入邮箱前缀": "Masukkan awalan email",
  "请选择": "Silakan pilih",
  "请选择 Cloudflare 渠道": "Pilih kanal Cloudflare",
  "请选择 Worker": "Pilih Worker",
  "请选择 zip 皮肤包": "Pilih paket zip tema",
  "请选择分组...": "Pilih grup...",
  "请选择同一来源范围的规则": "Pilih aturan dengan cakupan sumber yang sama",
  "请选择域名": "Pilih domain",
  "请选择来源": "Pilih sumber",
  "请选择来源；未单独配置的账号、子分组和 CF 地址会自动使用上层配置。": "Pilih sumber; akun, subgrup, dan alamat CF tanpa aturan khusus otomatis memakai konfigurasi induk.",
  "请选择标签": "Pilih label",
  "请选择标签...": "Pilih label...",
  "请选择渠道": "Pilih kanal",
  "请选择目标分组": "Pilih grup tujuan",
  "请选择要修改的账号": "Pilih akun yang akan diubah",
  "请选择要删除的临时邮箱": "Pilih email sementara yang akan dihapus",
  "请选择要删除的账号": "Pilih akun yang akan dihapus",
  "请选择要刷新的账号": "Pilih akun yang akan disegarkan",
  "请选择要加入自动授权的账号": "Pilih akun untuk dimasukkan ke otorisasi otomatis",
  "请选择要导出的分组": "Pilih grup yang akan diekspor",
  "请选择要导出的账号": "Pilih akun yang akan diekspor",
  "请选择要授权的账号": "Pilih akun yang akan diotorisasi",
  "读写（readwrite）": "Baca & Tulis (readwrite)",
  "读取刷新策略失败": "Gagal membaca strategi penyegaran",
  "读取升级结果超时": "Waktu membaca hasil pembaruan habis",
  "读取方式: ${data.method}": "Metode Baca: ${data.method}",
  "读取本地保留邮件超时": "Waktu membaca email lokal habis",
  "账号": "Akun",
  "账号不存在": "Akun tidak ditemukan",
  "账号不存在或已删除": "Akun tidak ditemukan atau sudah dihapus",
  "账号代理": "Proksi Akun",
  "账号代理启用后，主代理连接失败时按顺序尝试。": "Saat proksi akun aktif, cadangan dicoba berurutan jika proksi utama gagal.",
  "账号代理已更新": "Proksi akun diperbarui",
  "账号代理或分组代理连接失败": "Koneksi proksi akun atau proksi grup gagal",
  "账号信息": "Informasi Akun",
  "账号信息无效，无法加入自动授权": "Info akun tidak valid, tidak dapat masuk otorisasi otomatis",
  "账号信息无效，无法重新授权": "Info akun tidak valid, tidak dapat otorisasi ulang",
  "账号停用": "Akun Nonaktif",
  "账号凭据和项目记录会保留，停用后不再参与新领取、Token 刷新和自动转发，可在主页批量启用恢复。": "Kredensial akun dan riwayat proyek tetap disimpan; saat nonaktif akun tidak ikut pengambilan baru, penyegaran Token, maupun penerusan otomatis, dan dapat diaktifkan kembali kapan saja.",
  "账号列表格式错误": "Format daftar akun salah",
  "账号启用": "Akun Aktif",
  "账号回退代理 1": "Proksi Cadangan Akun 1",
  "账号回退代理 2": "Proksi Cadangan Akun 2",
  "账号密码为空或无法解密，请先在编辑中设置密码": "Sandi akun kosong atau gagal didekripsi, atur sandi terlebih dahulu lewat menu Edit",
  "账号已保存": "Akun disimpan",
  "账号更新成功": "Akun berhasil diperbarui",
  "账号状态仅支持 active 或 inactive": "Status akun hanya mendukung active atau inactive",
  "账号级转发请在“编辑邮箱账号”里开启，这里不再提供无效的分组级开关。": "Aktifkan penerusan tingkat akun melalui \"Edit Akun Email\"; sakelar tingkat grup tidak lagi disediakan di sini.",
  "账号间拉取间隔必须在 0-60 秒之间": "Jeda pengambilan antar-akun harus antara 0–60 detik",
  "账号间隔（秒）": "Jeda Antar-Akun (Detik)",
  "账号：${accountEmail || '未知'}": "Akun: ${accountEmail || 'Tak Diketahui'}",
  "转发为邮件，适合归档或再次分发。": "Teruskan sebagai email, cocok untuk pengarsipan atau distribusi ulang.",
  "转发到 Telegram，适合即时提醒。": "Teruskan ke Telegram, cocok untuk notifikasi instan.",
  "转发到邮箱": "Teruskan ke Email",
  "转发并行 worker 数必须在 1-10 之间": "Jumlah worker paralel penerusan harus antara 1–10",
  "转发执行模式无效": "Mode eksekusi penerusan tidak valid",
  "转发日志": "Log Penerusan",
  "转发检查正在执行中，请稍后再试": "Pemeriksaan penerusan sedang berjalan, coba lagi nanti",
  "转发渠道": "Kanal Penerusan",
  "转发至": "Teruskan ke",
  "转发规则": "Aturan Penerusan",
  "转发规则表格，可左右滚动": "Tabel aturan penerusan, dapat digeser mendatar",
  "转发轮询间隔必须在 20-3600 秒之间": "Interval pemeriksaan penerusan harus antara 20–3600 detik",
  "转发邮件时间范围必须在 0-10080 分钟之间": "Rentang waktu email penerusan harus antara 0–10080 menit",
  "轮换结果未记录": "Hasil rotasi tidak tercatat",
  "轮询与普通邮箱筛选": "Pemeriksaan Berkala & Filter Email Reguler",
  "轮询间隔（秒）": "Interval Pemeriksaan (Detik)",
  "输入 AI API Key": "Masukkan AI API Key",
  "输入 GPTMail API Key": "Masukkan API Key GPTMail",
  "输入 Worker 名称筛选": "Ketik nama Worker untuk memfilter",
  "输入关键词筛选": "Ketik kata kunci untuk memfilter",
  "输入分组名称": "Masukkan nama grup",
  "输入分组名称筛选": "Ketik nama grup untuk memfilter",
  "输入或生成对外 API Key": "Masukkan atau buat API Key eksternal",
  "输入新密码（留空则不修改）": "Masukkan sandi baru (kosongkan jika tidak diubah)",
  "输入登录密码": "Masukkan sandi masuk",
  "输入访问码（区分大小写）": "Masukkan kode akses (peka huruf besar/kecil)",
  "输入邮箱地址筛选": "Ketik alamat email untuk memfilter",
  "输入邮箱密码": "Masukkan sandi email",
  "运行设置": "Pengaturan Runtime",
  "运行设置加载失败，请重新打开页面重试": "Gagal memuat pengaturan runtime, buka ulang halaman lalu coba lagi",
  "运行设置已保存。": "Pengaturan runtime disimpan.",
  "返回": "Kembali",
  "返回列表": "Kembali ke Daftar",
  "返回邮件列表": "Kembali ke Daftar Email",
  "返回邮箱": "Kembali ke Email",
  "还没有转发规则。先添加通知渠道，再新增来源关联。": "Belum ada aturan penerusan. Tambahkan kanal notifikasi dulu, lalu tambah relasi sumber.",
  "还没有通知渠道。点击“新增渠道”配置第一个通知目标。": "Belum ada kanal notifikasi. Klik \"Tambah Kanal\" untuk mengatur tujuan notifikasi pertama.",
  "进入到期窗口后每日检查，直到返回不同的新 Refresh Token。": "Memeriksa setiap hari setelah masuk jendela masa berlaku hingga mendapatkan Refresh Token baru.",
  "进度 ${data.current || 0}/${data.total || totalCount}": "Progres ${data.current || 0}/${data.total || totalCount}",
  "进行设置。": "untuk mengaturnya.",
  "远端移除": "Dihapus di Server",
  "连接中断": "Koneksi Terputus",
  "连接已中断": "Koneksi telah terputus",
  "连接有效": "Koneksi Aktif",
  "连接测试失败": "Uji koneksi gagal",
  "连接测试通过": "Uji koneksi berhasil",
  "连接选项": "Opsi Koneksi",
  "退出 Apple 会话": "Keluar Sesi Apple",
  "退出批量选择": "Keluar Pilih Massal",
  "退出登录": "Keluar",
  "选中的分组下没有邮箱账号": "Tidak ada akun email pada grup terpilih",
  "选中的账号不存在或没有可导出的上传账号": "Akun terpilih tidak ditemukan atau tidak ada akun unggahan yang dapat diekspor",
  "选中的账号不存在或没有可导出的邮箱账号": "Akun terpilih tidak ditemukan atau tidak ada akun email yang dapat diekspor",
  "选择 ${escapeHtml(itemEmail)}": "Pilih ${escapeHtml(itemEmail)}",
  "选择一封邮件": "Pilih satu email",
  "选择一封邮件查看详情": "Pilih email untuk melihat detail",
  "选择分组": "Pilih Grup",
  "选择后会自动带出 SMTP 主机、端口和连接方式，你仍然可以继续手动修改。": "Memilih penyedia akan mengisi otomatis host SMTP, port, dan jenis koneksi; Anda tetap dapat mengubahnya manual.",
  "选择所有登录设备统一使用的系统级界面皮肤。": "Pilih tema antarmuka sistem yang berlaku untuk semua perangkat.",
  "选择提供商": "Pilih Penyedia",
  "选择标签": "Pilih Label",
  "选择目标分组": "Pilih Grup Tujuan",
  "选择自动刷新方式。保存到期或停用模式后，旧策略会关闭且不能重新启用；旧周期字段仍保留。": "Pilih metode penyegaran otomatis. Setelah menyimpan mode masa berlaku atau nonaktif, strategi lama dimatikan permanen.",
  "选择要导出的分组": "Pilih Grup untuk Diekspor",
  "选择规则：${escapeHtml(forwardingPolicyLabel(policy))}": "Pilih aturan: ${escapeHtml(forwardingPolicyLabel(policy))}",
  "选择颜色": "Pilih Warna",
  "通知方式": "Metode Notifikasi",
  "通知渠道": "Kanal Notifikasi",
  "通知渠道与继承设置": "Kanal Notifikasi & Pewarisan",
  "通知渠道已停用": "Kanal notifikasi dinonaktifkan",
  "通知渠道表格，可左右滚动": "Tabel kanal notifikasi, dapat digeser mendatar",
  "通知目标": "Tujuan Notifikasi",
  "通知目标：": "Tujuan Notifikasi:",
  "通知类型": "Jenis Notifikasi",
  "通知设置": "Pengaturan Notifikasi",
  "通过群机器人 Webhook 推送到企业微信群。": "Kirim ke grup WeCom melalui Webhook bot grup.",
  "通过群机器人 Webhook 推送邮件摘要。": "Kirim ringkasan email melalui Webhook bot grup.",
  "邮件": "Email",
  "邮件 ID：${escapeHtml(log.message_id || '-')}": "ID Email: ${escapeHtml(log.message_id || '-')}",
  "邮件不在分享范围内": "Email berada di luar cakupan berbagi",
  "邮件不存在": "Email tidak ditemukan",
  "邮件不存在或无权访问": "Email tidak ditemukan atau akses ditolak",
  "邮件不属于该隐藏地址或缺少收件证据": "Email bukan milik alamat tersembunyi ini atau bukti penerima tidak ada",
  "邮件关键词": "Kata Kunci Email",
  "邮件已删除": "Email dihapus",
  "邮件已提交发送": "Email dikirim untuk pengiriman",
  "邮件已清空": "Email dikosongkan",
  "邮件已移回收件箱": "Email dipindahkan ke Kotak Masuk",
  "邮件提交失败，请检查收件人和账号状态后重试": "Gagal mengirim email, periksa penerima dan status akun lalu coba lagi",
  "邮件提交结果不确定，请确认后再决定是否重新发送": "Status pengiriman email belum pasti, periksa terlebih dahulu sebelum mengirim ulang",
  "邮件数量限制应为 1 到 50 的整数": "Batas jumlah email harus bilangan bulat 1 hingga 50",
  "邮件文件夹": "Folder Email",
  "邮件条件": "Syarat Email",
  "邮件来源": "Sumber Email",
  "邮件正在提交，请等待结果返回": "Email sedang dikirim, harap tunggu hasilnya",
  "邮件正文": "Isi Email",
  "邮件筛选条件请在各条转发规则中设置。若需补扫历史，请在账号转发日志中回退游标；已成功的投递仍会去重。": "Atur syarat filter email pada masing-masing aturan penerusan. Untuk memindai ulang riwayat, mundurkan kursor di log penerusan akun.",
  "邮件获取超时": "Batas Waktu Ambil Email",
  "邮件获取超时必须在 30-300 秒之间": "Batas waktu ambil email harus antara 30–300 detik",
  "邮件详情": "Detail Email",
  "邮件转发": "Penerusan Email",
  "邮件通知管理": "Kelola Notifikasi Email",
  "邮件附件": "Lampiran Email",
  "邮箱": "Email",
  "邮箱----IMAP密码": "email----sandi_IMAP",
  "邮箱----IMAP授权码/应用密码": "email----kode_IMAP/sandi_aplikasi",
  "邮箱----密码": "email----sandi",
  "邮箱----密码----client_id----refresh_token": "email----sandi----client_id----refresh_token",
  "邮箱:": "Email:",
  "邮箱|别名|备注|标签": "Email | Alias | Catatan | Label",
  "邮箱、Client ID 和 Refresh Token 不能为空": "Email, Client ID, dan Refresh Token wajib diisi",
  "邮箱、分组、域名或邮件条件": "Email, grup, domain, atau syarat email",
  "邮箱不能为空": "Email wajib diisi",
  "邮箱分享": "Berbagi Email",
  "邮箱列表": "Daftar Email",
  "邮箱前缀": "Awalan Email",
  "邮箱名": "Nama Email",
  "邮箱和 IMAP 密码不能为空": "Email dan sandi IMAP wajib diisi",
  "邮箱地址": "Alamat Email",
  "邮箱地址不能为空": "Alamat email wajib diisi",
  "邮箱地址已复制": "Alamat email disalin",
  "邮箱域名列表": "Daftar Domain Email",
  "邮箱已复制": "Email disalin",
  "邮箱已存在": "Email sudah ada",
  "邮箱或密码为空": "Email atau sandi kosong",
  "邮箱或密码无效，无法加入自动授权": "Email atau sandi tidak valid, tidak dapat masuk otorisasi otomatis",
  "邮箱服务商拦截了当前 IMAP 登录（Unsafe Login），请检查 IMAP 开关、授权码和当前网络环境": "Penyedia email memblokir login IMAP saat ini (Unsafe Login); periksa status IMAP, kode otorisasi, dan jaringan",
  "邮箱格式无效": "Format email tidak valid",
  "邮箱类型": "Jenis Email",
  "邮箱账号": "Akun Email",
  "邮箱账号 {email_addr} 不存在": "Akun email {email_addr} tidak ditemukan",
  "邮箱账号不存在": "Akun email tidak ditemukan",
  "邮箱账号（保存时可选）": "Akun Email (Opsional saat menyimpan)",
  "邮箱间刷新间隔": "Jeda Penyegaran Antar-Email",
  "部分失败": "Sebagian Gagal",
  "部分转发规则已不存在，请刷新后重试": "Sebagian aturan penerusan sudah tidak ada, segarkan lalu coba lagi",
  "配置多套自建 Cloudflare Temp Email 实例的连接信息与管理凭证。": "Atur koneksi dan kredensial admin untuk beberapa instance Cloudflare Temp Email mandiri.",
  "配置接收邮箱与 SMTP 服务器，用于邮件形式的二次转发。": "Atur email penerima dan server SMTP untuk meneruskan pesan via email.",
  "重新 Graph 授权": "Otorisasi Ulang Graph",
  "重新授权": "Otorisasi Ulang",
  "重新授权失败": "Otorisasi ulang gagal",
  "重新授权失败:": "Otorisasi ulang gagal:",
  "重新授权已保存，但自动刷新验证失败": "Otorisasi ulang disimpan, tetapi verifikasi penyegaran otomatis gagal",
  "重新授权并刷新": "Otorisasi Ulang & Segarkan",
  "重新授权成功，Token 刷新验证通过": "Otorisasi ulang berhasil, verifikasi penyegaran Token lolos",
  "重置转发游标失败": "Gagal mereset kursor penerusan",
  "重试": "Coba Ulang",
  "重试失败": "Gagal mencoba ulang",
  "重试请求失败": "Permintaan coba ulang gagal",
  "针对": "Khusus untuk akun yang",
  "链接失效": "Tautan Tidak Berlaku",
  "错误代码/类型": "Kode / Jenis Galat",
  "错误代码: ${escapeHtml(String(codeText))}": "Kode Galat: ${escapeHtml(String(codeText))}",
  "错误信息 (用户友好)": "Pesan Galat",
  "错误详情已复制": "Detail galat disalin",
  "长按邮箱名拖动排序，松开后自动保存": "Tekan lama nama email lalu seret untuk mengurutkan, otomatis disimpan saat dilepas",
  "长按邮箱名拖动排序，松开后自动保存。": "Tekan lama nama email lalu seret untuk mengurutkan, otomatis disimpan saat dilepas.",
  "阿里邮箱": "AliMail",
  "阿里邮箱默认 SSL 465。": "AliMail bawaan SSL 465.",
  "附件": "Lampiran",
  "附件 (${attachments.length})": "Lampiran (${attachments.length})",
  "附件下载失败": "Gagal mengunduh lampiran",
  "附件下载已开始": "Unduhan lampiran dimulai",
  "附件已打包，下载已开始": "Lampiran dikemas, unduhan dimulai",
  "隐藏 IMAP 密码": "Sembunyikan Sandi IMAP",
  "隐藏分组描述": "Sembunyikan Deskripsi Grup",
  "隐藏列表": "Sembunyikan Daftar",
  "隐藏地址状态已更新。": "Status alamat tersembunyi diperbarui.",
  "隐藏地址邮件扫描未完成": "Pemindaian email alamat tersembunyi belum selesai",
  "隐藏地址邮件扫描超时或未完成": "Waktu pemindaian email alamat tersembunyi habis atau belum selesai",
  "隐藏地址邮件扫描达到上限或未完成": "Pemindaian email alamat tersembunyi mencapai batas atau belum selesai",
  "隐藏堆栈/细节": "Sembunyikan Stack/Detail",
  "隐藏密码": "Sembunyikan Sandi",
  "隐藏邮件地址": "Alamat Email Tersembunyi",
  "需要二次验证": "Perlu Verifikasi 2 Langkah",
  "需要人工处理": "Perlu Tindakan Manual",
  "需访问码": "Perlu Kode Akses",
  "非垃圾邮件": "Bukan Spam",
  "项目 Key *": "Key Proyek *",
  "项目「${projectKey}」${headline}：新增 ${Number(summary.added_count || 0)} 个，移除 ${Number(summary.deleted_count || 0)} 个": "Proyek \"${projectKey}\" ${headline}: ditambah ${Number(summary.added_count || 0)}, dihapus ${Number(summary.deleted_count || 0)}",
  "项目不存在": "Proyek tidak ditemukan",
  "项目分组范围": "Cakupan Grup Proyek",
  "项目已停用": "Proyek dinonaktifkan",
  "项目已删除": "Proyek dihapus",
  "项目已启动": "Proyek diaktifkan",
  "项目已恢复": "Proyek dipulihkan",
  "项目把邮箱池里的邮箱按项目维度独立管理：同一个邮箱可以参与多个项目，各项目状态互不影响；领取、成功、失败等明细状态请通过项目 API 查看。删除项目只移除项目关联，不会删除邮箱账号本身。": "Proyek mengelola pool email secara terpisah per proyek: satu email dapat mengikuti beberapa proyek tanpa saling memengaruhi; status rinci dilihat melalui API proyek. Menghapus proyek hanya melepas relasi tanpa menghapus akun email.",
  "项目显示名称": "Nama Tampilan Proyek",
  "项目用途说明": "Keterangan Proyek",
  "项目管理": "Kelola Proyek",
  "项目管理入口": "Menu Kelola Proyek",
  "项目账号已标记失败": "Akun proyek ditandai gagal",
  "项目账号已标记成功": "Akun proyek ditandai berhasil",
  "项目账号已释放": "Akun proyek dilepaskan",
  "项目账号状态不匹配": "Status akun proyek tidak cocok",
  "项目账号状态不匹配或正在领取中": "Status akun proyek tidak cocok atau sedang diambil",
  "项目邮箱已恢复": "Email proyek dipulihkan",
  "项目邮箱已移除": "Email proyek dihapus dari proyek",
  "预览 CF 完整收件地址": "Pratinjau Alamat Penerima CF Lengkap",
  "预览 Worker": "Pratinjau Worker",
  "预览已保存配置": "Pratinjau Konfigurasi Tersimpan",
  "预览邮箱": "Pratinjau Email",
  "领取中": "Sedang Diambil",
  "飞书": "Feishu",
  "飞书机器人转发": "Penerusan Bot Feishu",
  "飞书测试发送失败，请检查当前表单配置": "Pengiriman uji Feishu gagal, periksa konfigurasi formulir saat ini",
  "飞书测试消息已发送，请检查机器人所在群聊": "Pesan uji Feishu terkirim, periksa obrolan grup bot",
  "首次授权成功并新建正式账号": "otorisasi pertama berhasil dan akun resmi baru dibuat",
  "首选通道失败时会自动回退到另一通道，并记录实际成功通道。": "Otomatis beralih ke jalur lain bila jalur utama gagal, serta mencatat jalur yang berhasil.",
  "验证已过期，请重新验证": "Verifikasi kedaluwarsa, silakan verifikasi ulang",
  "验证成功，Token 未轮换，继续使用原 Token": "Verifikasi berhasil, Token tidak dirotasi, tetap memakai Token lama",
  "验证表达式": "Validasi Ekspresi",
  "默认": "Bawaan",
  "默认 RT 寿命": "Masa Aktif RT Bawaan",
  "默认 RT 寿命必须在 1-3650 天之间": "Masa aktif RT bawaan harus antara 1–3650 hari",
  "默认关闭。开启后，普通 Outlook/IMAP 邮箱的列表元数据和已查看的部分正文会保存到本机 SQLite，用于本地优先加载与离线回看；不会保存附件二进制或原始 MIME。": "Bawaan mati. Jika aktif, metadata daftar dan sebagian isi email Outlook/IMAP reguler disimpan ke SQLite lokal untuk pemuatan cepat; tidak menyimpan biner lampiran atau MIME mentah.",
  "默认分组": "Grup Bawaan",
  "默认分组不能删除": "Grup Bawaan tidak dapat dihapus",
  "默认折叠，展开后显示最近 100 条失败记录。": "Ciutkan secara bawaan; bentangkan untuk menampilkan 100 catatan gagal terbaru.",
  "默认折叠，展开后显示最近 100 条转发记录。": "Ciutkan secara bawaan; bentangkan untuk menampilkan 100 catatan penerusan terbaru.",
  "（Token 已更新 ${data.rotated_count}，未轮换 ${data.unrotated_count}）": " (Token diperbarui ${data.rotated_count}, tidak dirotasi ${data.unrotated_count})",
  "（停用）": " (Nonaktif)",
  "（已停用）": " (Nonaktif)",
  "（已加载 ${loadedAccountCount}/${totalAccountCount}）": " (Dimuat ${loadedAccountCount}/${totalAccountCount})",
  "（最前）": " (Paling Atas)",
  "（最后）": " (Paling Bawah)",
  "，其中 ${data.unknown_anchor_count} 个 RT 到期时间未知": ", dengan ${data.unknown_anchor_count} akun tanpa info masa berlaku RT",
  "，刷新间隔 ${data.delay_seconds} 秒": ", jeda penyegaran ${data.delay_seconds} detik",
  "，失败 ${data.failed_count} 个": ", gagal ${data.failed_count}",
  "：IMAP 令牌请求仅支持 HTTPS CONNECT / SOCKS5 代理，普通 HTTP 代理不可用。": ": Permintaan token IMAP hanya mendukung proksi HTTPS CONNECT / SOCKS5; proksi HTTP biasa tidak didukung.",
  "；同一来源范围可批量编辑": "; cakupan sumber yang sama dapat diedit massal",
  "；文档已经整理成适合 AI 读取的形状，直接喂给 AI，让 AI 按完整 API 使用登录密码而不是 API Key 对接即可。": "; dokumentasi sudah disusun ramah AI—berikan langsung ke AI agar terintegrasi memakai sandi masuk pada API Lengkap.",
  "；服务端会统一转小写。已存在的 Key 会按本次配置同步邮箱池。": "; server otomatis mengubah ke huruf kecil. Key yang sudah ada akan menyinkronkan ulang pool email.",
  "🎲 随机": "🎲 Acak",
  "🏷️ 标签管理": "🏷️ Kelola Label",
  "💡 解决建议": "💡 Saran Perbaikan",
  "📋 复制": "📋 Salin",
  "📋 复制全部": "📋 Salin Semua",
  "📥 全部邮件": "📥 Semua Email",
  "📨 收件箱": "📨 Kotak Masuk",
  "🔄 Token 刷新管理": "🔄 Kelola Penyegaran Token",
  "🔐 安全验证": "🔐 Verifikasi Keamanan",
  "🔑 授权并保存 Outlook 账号": "🔑 Otorisasi & Simpan Akun Outlook",
  "🔑 重新授权 Outlook 账号": "🔑 Otorisasi Ulang Akun Outlook",
  "🔑 随机生成": "🔑 Buat Acak",
  "🔗 打开": "🔗 Buka"
};

  // Whitespace-normalized lookup table for multi-space / multi-line template text
  var NORM_DICT = Object.create(null);
  var PREFIX_COLON_DICT = Object.create(null);
  (function initLookupTables() {
    var keys = Object.keys(DICT);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var v = DICT[k];
      var nk = k.replace(/\s+/g, ' ').trim();
      if (nk && !(nk in NORM_DICT)) {
        NORM_DICT[nk] = v;
      }
      if (k.slice(-1) === ':' || k.slice(-1) === '：') {
        var bare = k.slice(0, -1).trim();
        var bareVal = v.replace(/[:：]\s*$/, '').trim();
        if (bare) PREFIX_COLON_DICT[bare] = bareVal;
      }
    }
  })();

  // Compiled parameterized patterns [regexSource, replacementWithNullMarkers]
  var RAW_PATTERNS = [
  [
    "^确定删除项目「([\\s\\S]+?)」吗？删除后项目的邮箱池关联将被移除，但不会删除邮箱账号本身；有邮箱正在领取中时无法删除。$",
    "Yakin ingin menghapus proyek \"\u00001\u0000\"? Relasi pool email proyek akan dihapus tanpa menghapus akun email itu sendiri; proyek tidak dapat dihapus jika ada email yang sedang diambil."
  ],
  [
    "^确定删除选中的 ([\\s\\S]+?) 条转发规则？\\s*\\n\\s*\\s*\\n\\s*只删除所选规则，来源将使用上层配置；删除默认规则后默认不通知。$",
    "Yakin ingin menghapus \u00001\u0000 aturan penerusan terpilih?\n\nHanya aturan terpilih yang dihapus dan sumber akan memakai konfigurasi induk; jika aturan bawaan dihapus maka notifikasi bawaan mati."
  ],
  [
    "^当前生效模式：([\\s\\S]+?)。旧周期字段保留但只读；选择新模式并保存后，旧策略会永久关闭。$",
    "Mode Aktif: \u00001\u0000. Kolom periode lama hanya baca; memilih dan menyimpan mode baru akan mematikan strategi lama secara permanen."
  ],
  [
    "^所选来源中有 ([\\s\\S]+?) 项已有转发规则，可在列表编辑；新增关联不会覆盖已有规则。$",
    "\u00001\u0000 sumber terpilih sudah memiliki aturan penerusan dan dapat diedit di daftar; menambah relasi baru tidak menimpa aturan yang ada."
  ],
  [
    "^该分组下有 ([\\s\\S]+?) 个子分组，删除后子分组将一并删除，所有邮箱将移至默认分组$",
    "Grup ini memiliki \u00001\u0000 subgrup; jika dihapus seluruh subgrup ikut terhapus dan semua email dipindahkan ke Grup Bawaan"
  ],
  [
    "^确定要删除选中的 ([\\s\\S]+?) 个分享链接吗？删除后链接将永久失效且不可恢复。$",
    "Yakin ingin menghapus \u00001\u0000 tautan berbagi terpilih? Tautan akan tidak berlaku secara permanen."
  ],
  [
    "^确定要清空所选 ([\\s\\S]+?) 个邮箱的账号代理，并改为继承分组代理吗？$",
    "Yakin ingin menghapus proksi akun pada \u00001\u0000 email terpilih dan beralih mewarisi proksi grup?"
  ],
  [
    "^已选 ([\\s\\S]+?) 个来源，覆盖 ([\\s\\S]+?) 个邮箱，其中 ([\\s\\S]+?) 个活跃。通知由来源规则决定。$",
    "\u00001\u0000 sumber dipilih, mencakup \u00002\u0000 email (\u00003\u0000 aktif). Notifikasi ditentukan oleh aturan sumber."
  ],
  [
    "^当前生效模式：([\\s\\S]+?)。本区旧启停、Cron 和周期配置正在控制自动刷新。$",
    "Mode Aktif: \u00001\u0000. Konfigurasi aktif/nonaktif, Cron, dan periode lama di bagian ini sedang mengatur penyegaran otomatis."
  ],
  [
    "^确定要([\\s\\S]+?)所选 ([\\s\\S]+?) 个账号吗？已处于目标状态的账号会自动跳过。([\\s\\S]*?)$",
    "Yakin ingin \u00001\u0000 \u00002\u0000 akun terpilih? Akun yang sudah berada pada status tujuan akan dilewati.\u00003\u0000"
  ],
  [
    "^确定要删除临时邮箱 ([\\s\\S]+?) 吗？\\s*\\n\\s*该邮箱的所有邮件也将被删除。$",
    "Yakin ingin menghapus email sementara \u00001\u0000?\nSeluruh pesan pada email tersebut juga akan dihapus."
  ],
  [
    "^当前生效模式：([\\s\\S]+?)。旧刷新策略已永久关闭，不能再次开启。$",
    "Mode Aktif: \u00001\u0000. Strategi penyegaran lama telah dimatikan permanen."
  ],
  [
    "^旧版全量刷新周期为 ([\\s\\S]+?) 天；其余旧字段和值保持不变。$",
    "Periode segarkan penuh lama adalah \u00001\u0000 hari; kolom dan nilai lama lainnya tetap."
  ],
  [
    "^确定要永久删除选中的 ([\\s\\S]+?) 封邮件吗？此操作不可恢复！$",
    "Yakin ingin menghapus permanen \u00001\u0000 email terpilih? Tindakan ini tidak dapat dibatalkan!"
  ],
  [
    "^确定要为所选 ([\\s\\S]+?) 个邮箱([\\s\\S]+?)吗？其中 ([\\s\\S]+?) 个([\\s\\S]+?)账号会自动跳过。$",
    "Yakin ingin \u00002\u0000 untuk \u00001\u0000 email terpilih? \u00003\u0000 akun (\u00004\u0000) akan dilewati otomatis."
  ],
  [
    "^确定要删除所选 ([\\s\\S]+?) 个上传账号吗？此操作不可恢复。$",
    "Yakin ingin menghapus \u00001\u0000 akun unggahan terpilih? Tindakan ini tidak dapat dibatalkan."
  ],
  [
    "^永不过期的链接会持续显示未来最新的 ([\\s\\S]+?) 封邮件。$",
    "Tautan tanpa kedaluwarsa akan terus menampilkan \u00001\u0000 email terbaru."
  ],
  [
    "^收件箱和垃圾邮件分别仅显示各自最新 ([\\s\\S]+?) 封邮件$",
    "Kotak Masuk dan Spam masing-masing hanya menampilkan \u00001\u0000 email terbaru"
  ],
  [
    "^格式：邮箱----IMAP授权码\\/应用密码，每行一个。当前类型：([\\s\\S]+?)。$",
    "Format: email----kode_IMAP/sandi_aplikasi, satu per baris. Jenis saat ini: \u00001\u0000."
  ],
  [
    "^确定要删除选中的 ([\\s\\S]+?) 个账号吗？此操作不可恢复。$",
    "Yakin ingin menghapus \u00001\u0000 akun terpilih? Tindakan ini tidak dapat dibatalkan."
  ],
  [
    "^确定按当前授权模式串行授权所选 ([\\s\\S]+?) 个账号吗？$",
    "Yakin ingin mengotorisasi \u00001\u0000 akun terpilih secara serial dengan mode otorisasi saat ini?"
  ],
  [
    "^旧版 Cron 当前为“([\\s\\S]+?)”；每次触发都会全量刷新 Outlook 账号。$",
    "Cron lama saat ini \"\u00001\u0000\"; setiap pemicuan menyegarkan penuh seluruh akun Outlook."
  ],
  [
    "^确定将所选 ([\\s\\S]+?) 个 Outlook 账号加入自动授权队列吗？$",
    "Yakin ingin memasukkan \u00001\u0000 akun Outlook terpilih ke antrean otorisasi otomatis?"
  ],
  [
    "^【用户错误信息】\\s*\\n\\s*([\\s\\S]+?)\\s*\\n\\s*\\s*\\n\\s*【错误详情】\\s*\\n\\s*Code: ([\\s\\S]+?)\\s*\\n\\s*Type: ([\\s\\S]+?)\\s*\\n\\s*Status: ([\\s\\S]+?)\\s*\\n\\s*Trace ID: ([\\s\\S]+?)\\s*\\n\\s*\\s*\\n\\s*【技术堆栈\\/细节】\\s*\\n\\s*([\\s\\S]+)$",
    "[Pesan Galat]\n\u00001\u0000\n\n[Detail Galat]\nCode: \u00002\u0000\nType: \u00003\u0000\nStatus: \u00004\u0000\nTrace ID: \u00005\u0000\n\n[Stack Teknis / Rincian]\n\u00006\u0000"
  ],
  [
    "^确定要删除所选 ([\\s\\S]+?) 个([\\s\\S]+?)吗？此操作不可恢复。$",
    "Yakin ingin menghapus \u00001\u0000 \u00002\u0000 terpilih? Tindakan ini tidak dapat dibatalkan."
  ],
  [
    "^确定要为所选 ([\\s\\S]+?) 个邮箱设置账号代理吗？$",
    "Yakin ingin mengatur proksi akun untuk \u00001\u0000 email terpilih?"
  ],
  [
    "^([\\s\\S]+?)，长按拖动排序，也可按上下方向键调整$",
    "\u00001\u0000, tekan lama dan seret untuk mengurutkan, atau gunakan tombol panah atas/bawah"
  ],
  [
    "^AI 清洗后用户名数量为 ([\\s\\S]+?) 个，必须等于 ([\\s\\S]+?) 个$",
    "Jumlah nama pengguna AI setelah dibersihkan adalah \u00001\u0000, harus sama dengan \u00002\u0000"
  ],
  [
    "^确定要删除账号 ([\\s\\S]+?) 吗？此操作不可恢复。$",
    "Yakin ingin menghapus akun \u00001\u0000? Tindakan ini tidak dapat dibatalkan."
  ],
  [
    "^访问码：([\\s\\S]+?)（请保存，关闭后无法再次查看）$",
    "Kode Akses: \u00001\u0000 (simpan sekarang, tidak dapat dilihat lagi setelah ditutup)"
  ],
  [
    "^确定要清空临时邮箱 ([\\s\\S]+?) 的所有邮件吗？$",
    "Yakin ingin mengosongkan semua pesan di email sementara \u00001\u0000?"
  ],
  [
    "^AI 返回用户名数量为 ([\\s\\S]+?) 个，必须等于 ([\\s\\S]+?) 个$",
    "Jumlah nama pengguna dari AI adalah \u00001\u0000, harus sama dengan \u00002\u0000"
  ],
  [
    "^已处理 ([\\s\\S]+?) 个账号：新增 ([\\s\\S]+?)，重新入队 ([\\s\\S]+?)，失败 ([\\s\\S]+)$",
    "Diproses \u00001\u0000 akun (baru \u00002\u0000, antre ulang \u00003\u0000, gagal \u00004\u0000)"
  ],
  [
    "^将下载 ([\\s\\S]+?) 并自动重启应用，确认继续？$",
    "Akan mengunduh \u00001\u0000 dan memulai ulang aplikasi secara otomatis. Lanjutkan?"
  ],
  [
    "^发送请求过于频繁，请在 ([\\s\\S]+?) 秒后重试$",
    "Permintaan kirim terlalu sering, coba lagi dalam \u00001\u0000 detik"
  ],
  [
    "^登录失败次数过多，请在 ([\\s\\S]+?) 秒后重试$",
    "Terlalu banyak percobaan masuk gagal, coba lagi dalam \u00001\u0000 detik"
  ],
  [
    "^确定要取消选中的 ([\\s\\S]+?) 个分享链接吗？$",
    "Yakin ingin membatalkan \u00001\u0000 tautan berbagi terpilih?"
  ],
  [
    "^([\\s\\S]*?)。此提示每个新版本只会显示一次。$",
    "\u00001\u0000. Pemberitahuan ini hanya muncul sekali setiap versi baru."
  ],
  [
    "^确定要刷新所选 ([\\s\\S]+?) 个邮箱的 Token 吗？$",
    "Yakin ingin menyegarkan Token untuk \u00001\u0000 email terpilih?"
  ],
  [
    "^确定要刷新选中的 ([\\s\\S]+?) 个账号 Token 吗？$",
    "Yakin ingin menyegarkan Token untuk \u00001\u0000 akun terpilih?"
  ],
  [
    "^开始批量授权，共 ([\\s\\S]+?) 个账号（串行）$",
    "Memulai otorisasi massal untuk \u00001\u0000 akun (serial)"
  ],
  [
    "^批量刷新完成：成功 ([\\s\\S]+?)([\\s\\S]*?)，失败 ([\\s\\S]+?)，跳过 ([\\s\\S]+)$",
    "Segarkan massal selesai: berhasil \u00001\u0000\u00002\u0000, gagal \u00003\u0000, dilewati \u00004\u0000"
  ],
  [
    "^确定要从该邮箱移除标签 \"([\\s\\S]+?)\" 吗？$",
    "Yakin ingin melepas label \"\u00001\u0000\" dari email ini?"
  ],
  [
    "^iCloud 托管别名（只读，请前往 iCloud 管理）：([\\s\\S]+)$",
    "Alias terkelola iCloud (baca saja, buka Kelola iCloud): \u00001\u0000"
  ],
  [
    "^AI 用户名生成响应不是有效 JSON: ([\\s\\S]+)$",
    "Respons pembuatan nama pengguna AI bukan JSON yang valid: \u00001\u0000"
  ],
  [
    "^已拦截 ([\\s\\S]+?) 处远程图片或样式$",
    "\u00001\u0000 gambar atau gaya jarak jauh diblokir"
  ],
  [
    "^批量授权：开始处理 ([\\s\\S]+?)（剩余 ([\\s\\S]+?)）$",
    "Otorisasi massal: memproses \u00001\u0000 (tersisa \u00002\u0000)"
  ],
  [
    "^确定要为所选 ([\\s\\S]+?) 个邮箱([\\s\\S]+?)吗？$",
    "Yakin ingin \u00002\u0000 untuk \u00001\u0000 email terpilih?"
  ],
  [
    "^([\\s\\S]+?) 个通知渠道，([\\s\\S]+?) 条转发规则$",
    "\u00001\u0000 kanal notifikasi, \u00002\u0000 aturan penerusan"
  ],
  [
    "^搜索关键词最多支持 ([\\s\\S]+?) 个$",
    "Kata kunci pencarian maksimal \u00001\u0000 kata"
  ],
  [
    "^用户名数量必须等于 ([\\s\\S]+?) 个$",
    "Jumlah nama pengguna harus sama dengan \u00001\u0000"
  ],
  [
    "^，其中 ([\\s\\S]+?) 个 RT 到期时间未知$",
    ", dengan \u00001\u0000 akun tanpa info masa berlaku RT"
  ],
  [
    "^已设为已读 ([\\s\\S]+?) 封，失败 ([\\s\\S]+?) 封$",
    "Ditandai dibaca \u00001\u0000 email, gagal \u00002\u0000 email"
  ],
  [
    "^已选 ([\\s\\S]+?) 项，当前筛选外 ([\\s\\S]+?) 项$",
    "\u00001\u0000 item dipilih, \u00002\u0000 di luar filter saat ini"
  ],
  [
    "^AI 用户名生成请求失败: ([\\s\\S]+)$",
    "Permintaan pembuatan nama pengguna AI gagal: \u00001\u0000"
  ],
  [
    "^已将 ([\\s\\S]+?) 封邮件设为已读$",
    "\u00001\u0000 email ditandai dibaca"
  ],
  [
    "^成功处理 ([\\s\\S]+?) 个临时邮箱$",
    "Berhasil memproses \u00001\u0000 email sementara"
  ],
  [
    "^本次共需处理 ([\\s\\S]+?) 个账号([\\s\\S]*?)([\\s\\S]*?)$",
    "Total \u00001\u0000 akun akan diproses\u00002\u0000\u00003\u0000"
  ],
  [
    "^第 ([\\s\\S]+?) 个用户名格式无效$",
    "Format nama pengguna ke-\u00001\u0000 tidak valid"
  ],
  [
    "^分享链接仅支持访问: ([\\s\\S]+)$",
    "Tautan berbagi hanya mendukung akses ke: \u00001\u0000"
  ],
  [
    "^已重新加入自动授权：([\\s\\S]+)$",
    "Dimasukkan ulang ke otorisasi otomatis: \u00001\u0000"
  ],
  [
    "^导入进度: ([\\s\\S]+?)\\/([\\s\\S]+?) \\(([\\s\\S]+?)%\\) - 新增 ([\\s\\S]+?)，更新 ([\\s\\S]+)$",
    "Progres impor: \u00001\u0000/\u00002\u0000 (\u00003\u0000%) - Baru \u00004\u0000, Diperbarui \u00005\u0000"
  ],
  [
    "^WebDAV 测试成功，目录可写([\\s\\S]*?)$",
    "Uji WebDAV berhasil, direktori dapat ditulis\u00001\u0000"
  ],
  [
    "^项目「([\\s\\S]+?)」([\\s\\S]+?)：新增 ([\\s\\S]+?) 个，移除 ([\\s\\S]+?) 个$",
    "Proyek \"\u00001\u0000\" \u00002\u0000: ditambah \u00003\u0000, dihapus \u00004\u0000"
  ],
  [
    "^任务运行中：([\\s\\S]+?) \\/ ([\\s\\S]+?)，等待 ([\\s\\S]+?) 秒$",
    "Tugas berjalan: \u00001\u0000 / \u00002\u0000, menunggu \u00003\u0000 detik"
  ],
  [
    "^当前版本：([\\s\\S]+?) \\/ 最新版本：([\\s\\S]+)$",
    "Versi Saat Ini: \u00001\u0000 / Versi Terbaru: \u00002\u0000"
  ],
  [
    "^任务已停止：已处理 ([\\s\\S]+?) \\/ ([\\s\\S]+)$",
    "Tugas dihentikan: diproses \u00001\u0000 / \u00002\u0000"
  ],
  [
    "^最近成功 ([\\s\\S]+?) · 下次尝试 ([\\s\\S]+)$",
    "Berhasil terakhir \u00001\u0000 · Percobaan berikutnya \u00002\u0000"
  ],
  [
    "^确定要删除账号 ([\\s\\S]+?) 吗？$",
    "Yakin ingin menghapus akun \u00001\u0000?"
  ],
  [
    "^已删除 ([\\s\\S]+?) 个临时邮箱$",
    "\u00001\u0000 email sementara dihapus"
  ],
  [
    "^已加载全部 ([\\s\\S]+?) 个邮箱$",
    "Semua \u00001\u0000 email telah dimuat"
  ],
  [
    "^已复制 ([\\s\\S]+?) 个邮箱地址$",
    "\u00001\u0000 alamat email disalin"
  ],
  [
    "^已生成 ([\\s\\S]+?) 个临时邮箱([\\s\\S]*?)([\\s\\S]*?)$",
    "Berhasil membuat \u00001\u0000 email sementara\u00002\u0000\u00003\u0000"
  ],
  [
    "^有 ([\\s\\S]+?) 封新邮件已同步$",
    "\u00001\u0000 email baru tersinkron"
  ],
  [
    "^([\\s\\S]+?)，请检查网络后重试$",
    "\u00001\u0000, periksa jaringan lalu coba lagi"
  ],
  [
    "^保存刷新策略失败：([\\s\\S]+)$",
    "Gagal menyimpan strategi penyegaran: \u00001\u0000"
  ],
  [
    "^安装上传皮肤失败: ([\\s\\S]+)$",
    "Gagal memasang tema unggahan: \u00001\u0000"
  ],
  [
    "^触发转发检查失败: ([\\s\\S]+)$",
    "Gagal memicu pemeriksaan penerusan: \u00001\u0000"
  ],
  [
    "^([\\s\\S]+?)日志连接异常断开$",
    "Koneksi log \u00001\u0000 terputus"
  ],
  [
    "^请先选择要([\\s\\S]+?)的邮箱$",
    "Pilih email yang ingin di-\u00001\u0000 terlebih dahulu"
  ],
  [
    "^已删除 ([\\s\\S]+?) 封，失败 ([\\s\\S]+?) 封$",
    "Dihapus \u00001\u0000 email, gagal \u00002\u0000 email"
  ],
  [
    "^已选 ([\\s\\S]+?) 项，可刷新 ([\\s\\S]+?) 项([\\s\\S]*?)$",
    "\u00001\u0000 item dipilih, \u00002\u0000 dapat disegarkan\u00003\u0000"
  ],
  [
    "^数量必须在 1-([\\s\\S]+?) 之间$",
    "Jumlah harus antara 1–\u00001\u0000"
  ],
  [
    "^分享链接：([\\s\\S]+?)\\s*\\n\\s*访问码：([\\s\\S]+)$",
    "Tautan Berbagi: \u00001\u0000\nKode Akses: \u00002\u0000"
  ],
  [
    "^已移回收件箱（([\\s\\S]+?) 封）$",
    "Dipindahkan ke Kotak Masuk (\u00001\u0000 email)"
  ],
  [
    "^\\[已拦截远程图片\\] ([\\s\\S]+)$",
    "[Gambar Jarak Jauh Diblokir] \u00001\u0000"
  ],
  [
    "^已生成 ([\\s\\S]+?) 个用户名$",
    "\u00001\u0000 nama pengguna dibuat"
  ],
  [
    "^成功删除 ([\\s\\S]+?) 封邮件$",
    "Berhasil menghapus \u00001\u0000 email"
  ],
  [
    "^成功处理 ([\\s\\S]+?) 个账号$",
    "Berhasil memproses \u00001\u0000 akun"
  ],
  [
    "^成功导入 ([\\s\\S]+?) 个账号$",
    "Berhasil mengimpor \u00001\u0000 akun"
  ],
  [
    "^批量编辑 ([\\s\\S]+?) 条规则$",
    "Edit Massal \u00001\u0000 Aturan"
  ],
  [
    "^邮箱账号 ([\\s\\S]+?) 不存在$",
    "Akun email \u00001\u0000 tidak ditemukan"
  ],
  [
    "^临时邮箱已生成: ([\\s\\S]+)$",
    "Email sementara dibuat: \u00001\u0000"
  ],
  [
    "^已加入自动授权：([\\s\\S]+)$",
    "Masuk otorisasi otomatis: \u00001\u0000"
  ],
  [
    "^([\\s\\S]+?)过程中出现错误$",
    "Terjadi galat saat \u00001\u0000"
  ],
  [
    "^批量给([\\s\\S]+?)添加标签$",
    "Tambah Massal Label ke \u00001\u0000"
  ],
  [
    "^开始 ([\\s\\S]+?) OAuth 授权流程\\.\\.\\.$",
    "Memulai alur otorisasi OAuth \u00001\u0000..."
  ],
  [
    "^开始批量 ([\\s\\S]+?) OAuth 授权\\.\\.\\.$",
    "Memulai otorisasi OAuth \u00001\u0000 massal..."
  ],
  [
    "^（Token 已更新 ([\\s\\S]+?)，未轮换 ([\\s\\S]+?)）$",
    " (Token diperbarui \u00001\u0000, tidak dirotasi \u00002\u0000)"
  ],
  [
    "^显示 ([\\s\\S]+?) \\/ ([\\s\\S]+?) 项 · 已选 ([\\s\\S]+?) 项$",
    "Menampilkan \u00001\u0000 / \u00002\u0000 item · \u00003\u0000 dipilih"
  ],
  [
    "^安装 Git 皮肤失败: ([\\s\\S]+)$",
    "Gagal memasang tema Git: \u00001\u0000"
  ],
  [
    "^更新 Git 皮肤失败: ([\\s\\S]+)$",
    "Gagal memperbarui tema Git: \u00001\u0000"
  ],
  [
    "^已加载 ([\\s\\S]+?) \\/ ([\\s\\S]+?) 个邮箱$",
    "Dimuat \u00001\u0000 / \u00002\u0000 email"
  ],
  [
    "^复制邮箱\\+别名 \\(([\\s\\S]+?)\\)$",
    "Salin Email+Alias (\u00001\u0000)"
  ],
  [
    "^([\\s\\S]+?)完成：成功 ([\\s\\S]+?)，失败 ([\\s\\S]+)$",
    "\u00001\u0000 selesai: berhasil \u00002\u0000, gagal \u00003\u0000"
  ],
  [
    "^✗ 手动上传失败: ([\\s\\S]+)$",
    "✗ Unggah manual gagal: \u00001\u0000"
  ],
  [
    "^上次执行：([\\s\\S]+?)，状态：([\\s\\S]+)$",
    "Eksekusi terakhir: \u00001\u0000, status: \u00002\u0000"
  ],
  [
    "^已处理 ([\\s\\S]+?) 个账号，$",
    "Diproses \u00001\u0000 akun, "
  ],
  [
    "^正在自动刷新([\\s\\S]+?)\\.\\.\\.$",
    "Menyegarkan otomatis \u00001\u0000..."
  ],
  [
    "^已保存 ([\\s\\S]+?) 个别名$",
    "\u00001\u0000 alias disimpan"
  ],
  [
    "^已删除 ([\\s\\S]+?) 个账号$",
    "\u00001\u0000 akun dihapus"
  ],
  [
    "^已处理 ([\\s\\S]+?) 个账号$",
    "\u00001\u0000 akun diproses"
  ],
  [
    "^已选择 ([\\s\\S]+?) 个账号$",
    "\u00001\u0000 akun dipilih"
  ],
  [
    "^等待 ([\\s\\S]+?) 秒后继续$",
    "Menunggu \u00001\u0000 detik sebelum lanjut"
  ],
  [
    "^累计成功 ([\\s\\S]+?)，失败 ([\\s\\S]+)$",
    "Total berhasil \u00001\u0000, gagal \u00002\u0000"
  ],
  [
    "^令牌获取失败：([\\s\\S]+)$",
    "Gagal mengambil token: \u00001\u0000"
  ],
  [
    "^后台同步失败：([\\s\\S]+)$",
    "Sinkronisasi latar gagal: \u00001\u0000"
  ],
  [
    "^批量删除失败: ([\\s\\S]+)$",
    "Hapus massal gagal: \u00001\u0000"
  ],
  [
    "^批量取消失败: ([\\s\\S]+)$",
    "Pembatalan massal gagal: \u00001\u0000"
  ],
  [
    "^登录处理失败: ([\\s\\S]+)$",
    "Gagal memproses login: \u00001\u0000"
  ],
  [
    "^获取令牌失败: ([\\s\\S]+)$",
    "Gagal mengambil token: \u00001\u0000"
  ],
  [
    "^获取邮件失败：([\\s\\S]+)$",
    "Gagal mengambil email: \u00001\u0000"
  ],
  [
    "^加入自动授权([\\s\\S]*?)$",
    "Masuk Otorisasi Otomatis\u00001\u0000"
  ],
  [
    "^所选账号无需([\\s\\S]+)$",
    "Akun terpilih tidak perlu \u00001\u0000"
  ],
  [
    "^批量移除([\\s\\S]+?)标签$",
    "Lepas Massal Label \u00001\u0000"
  ],
  [
    "^正在准备([\\s\\S]+?)任务$",
    "Menyiapkan tugas \u00001\u0000"
  ],
  [
    "^Cron 表达式无效: ([\\s\\S]+)$",
    "Ekspresi Cron tidak valid: \u00001\u0000"
  ],
  [
    "^: 总计 ([\\s\\S]+?) 条记录$",
    ": total \u00001\u0000 data"
  ],
  [
    "^任务运行中：0 \\/ ([\\s\\S]+)$",
    "Tugas berjalan: 0 / \u00001\u0000"
  ],
  [
    "^任务已完成：([\\s\\S]+?) \\/ ([\\s\\S]+)$",
    "Tugas selesai: \u00001\u0000 / \u00002\u0000"
  ],
  [
    "^任务运行中：([\\s\\S]+?) \\/ ([\\s\\S]+)$",
    "Tugas berjalan: \u00001\u0000 / \u00002\u0000"
  ],
  [
    "^，刷新间隔 ([\\s\\S]+?) 秒$",
    ", jeda penyegaran \u00001\u0000 detik"
  ],
  [
    "^分组 ([\\s\\S]+?) 不存在$",
    "Grup \u00001\u0000 tidak ditemukan"
  ],
  [
    "^删除 ([\\s\\S]+?) 条规则$",
    "Hapus \u00001\u0000 Aturan"
  ],
  [
    "^已为 ([\\s\\S]+?) 个账号([\\s\\S]+)$",
    "Berhasil \u00002\u0000 untuk \u00001\u0000 akun"
  ],
  [
    "^已选 ([\\s\\S]+?) 个标签$",
    "\u00001\u0000 label dipilih"
  ],
  [
    "^([\\s\\S]+?) 的转发日志$",
    "Log penerusan \u00001\u0000"
  ],
  [
    "^已停止([\\s\\S]+?)任务$",
    "Tugas \u00001\u0000 dihentikan"
  ],
  [
    "^已删除账号 ([\\s\\S]+)$",
    "Akun \u00001\u0000 dihapus"
  ],
  [
    "^已删除项目 ([\\s\\S]+)$",
    "Proyek \u00001\u0000 dihapus"
  ],
  [
    "^已提交([\\s\\S]+?)任务$",
    "Tugas \u00001\u0000 dikirim"
  ],
  [
    "^([\\s\\S]+?) refresh_token 验证失败$",
    "Verifikasi refresh_token \u00001\u0000 gagal"
  ],
  [
    "^Cloudflare所有邮件 · ([\\s\\S]+)$",
    "Semua Email Cloudflare · \u00001\u0000"
  ],
  [
    "^✗ WebDAV 测试失败: ([\\s\\S]+)$",
    "✗ Uji WebDAV gagal: \u00001\u0000"
  ],
  [
    "^WebDAV 测试失败：([\\s\\S]+)$",
    "Uji WebDAV gagal: \u00001\u0000"
  ],
  [
    "^开始 ([\\s\\S]+?) OAuth 授权$",
    "Memulai otorisasi OAuth \u00001\u0000"
  ],
  [
    "^第 ([\\s\\S]+?)-([\\s\\S]+?) 项 \\/ 共 ([\\s\\S]+?) 项$",
    "Item \u00001\u0000–\u00002\u0000 dari \u00003\u0000"
  ],
  [
    "^仅支持 ([\\s\\S]+?) 段 Cron$",
    "Hanya mendukung Cron \u00001\u0000 kolom"
  ],
  [
    "^API 请求失败: ([\\s\\S]+)$",
    "Permintaan API gagal: \u00001\u0000"
  ],
  [
    "^✗ 验证失败: ([\\s\\S]+)$",
    "✗ Verifikasi gagal: \u00001\u0000"
  ],
  [
    "^下次执行：([\\s\\S]+?)（([\\s\\S]+?)）$",
    "Eksekusi berikutnya: \u00001\u0000 (\u00002\u0000)"
  ],
  [
    "^刷新已选 \\(([\\s\\S]+?)\\)$",
    "Segarkan Pilihan (\u00001\u0000)"
  ],
  [
    "^取消转发 \\(([\\s\\S]+?)\\)$",
    "Matikan Penerusan (\u00001\u0000)"
  ],
  [
    "^复制邮箱 \\(([\\s\\S]+?)\\)$",
    "Salin Email (\u00001\u0000)"
  ],
  [
    "^开启转发 \\(([\\s\\S]+?)\\)$",
    "Aktifkan Penerusan (\u00001\u0000)"
  ],
  [
    "^批量删除 \\(([\\s\\S]+?)\\)$",
    "Hapus Massal (\u00001\u0000)"
  ],
  [
    "^批量授权 \\(([\\s\\S]+?)\\)$",
    "Otorisasi Massal (\u00001\u0000)"
  ],
  [
    "^已([\\s\\S]+?) ([\\s\\S]+?) 个账号$",
    "Berhasil \u00001\u0000 \u00002\u0000 akun"
  ],
  [
    "^已删除 ([\\s\\S]+?) 个([\\s\\S]+)$",
    "\u00001\u0000 \u00002\u0000 dihapus"
  ],
  [
    "^成功 ([\\s\\S]+?)，失败 ([\\s\\S]+)$",
    "Berhasil \u00001\u0000, gagal \u00002\u0000"
  ],
  [
    "^暂无 ([\\s\\S]+?) 邮箱$",
    "Belum ada email \u00001\u0000"
  ],
  [
    "^下次执行: ([\\s\\S]+)$",
    "Eksekusi berikutnya: \u00001\u0000"
  ],
  [
    "^删除失败: ([\\s\\S]+)$",
    "Gagal menghapus: \u00001\u0000"
  ],
  [
    "^加载失败: ([\\s\\S]+)$",
    "Gagal memuat: \u00001\u0000"
  ],
  [
    "^可见范围：([\\s\\S]+)$",
    "Cakupan tampilan: \u00001\u0000"
  ],
  [
    "^所属分组: ([\\s\\S]+)$",
    "Grup: \u00001\u0000"
  ],
  [
    "^操作权限：([\\s\\S]+)$",
    "Izin aksi: \u00001\u0000"
  ],
  [
    "^最近文件：([\\s\\S]+)$",
    "Berkas terakhir: \u00001\u0000"
  ],
  [
    "^测试失败: ([\\s\\S]+)$",
    "Uji gagal: \u00001\u0000"
  ],
  [
    "^请求失败: ([\\s\\S]+)$",
    "Permintaan gagal: \u00001\u0000"
  ],
  [
    "^请求异常: ([\\s\\S]+)$",
    "Kesalahan permintaan: \u00001\u0000"
  ],
  [
    "^读取方式: ([\\s\\S]+)$",
    "Metode Baca: \u00001\u0000"
  ],
  [
    "^选择规则：([\\s\\S]+)$",
    "Pilih aturan: \u00001\u0000"
  ],
  [
    "^错误代码: ([\\s\\S]+)$",
    "Kode Galat: \u00001\u0000"
  ],
  [
    "^([\\s\\S]+?) 刷新失败$",
    "\u00001\u0000 gagal disegarkan"
  ],
  [
    "^([\\s\\S]+?) 重试失败$",
    "\u00001\u0000 gagal dicoba ulang"
  ],
  [
    "^([\\s\\S]+?) 重试完成$",
    "\u00001\u0000 selesai dicoba ulang"
  ],
  [
    "^([\\s\\S]+?) 项待处理$",
    "\u00001\u0000 tertunda"
  ],
  [
    "^([\\s\\S]+?)请求失败$",
    "Permintaan \u00001\u0000 gagal"
  ],
  [
    "^([\\s\\S]+?)账号失败$",
    "Gagal \u00001\u0000 akun"
  ],
  [
    "^取消全选([\\s\\S]+)$",
    "Batal Pilih Semua \u00001\u0000"
  ],
  [
    "^取消转发([\\s\\S]*?)$",
    "Matikan Penerusan\u00001\u0000"
  ],
  [
    "^已升级到 ([\\s\\S]+)$",
    "Diperbarui ke \u00001\u0000"
  ],
  [
    "^开启转发([\\s\\S]*?)$",
    "Aktifkan Penerusan\u00001\u0000"
  ],
  [
    "^开始刷新 ([\\s\\S]+)$",
    "Mulai menyegarkan \u00001\u0000"
  ],
  [
    "^开始重试 ([\\s\\S]+)$",
    "Mulai mencoba ulang \u00001\u0000"
  ],
  [
    "^所选账号([\\s\\S]+)$",
    "Akun terpilih \u00001\u0000"
  ],
  [
    "^批量([\\s\\S]+?)失败$",
    "Gagal \u00001\u0000 massal"
  ],
  [
    "^批量([\\s\\S]+?)账号$",
    "\u00001\u0000 Akun Massal"
  ],
  [
    "^批量删除([\\s\\S]+)$",
    "Hapus Massal \u00001\u0000"
  ],
  [
    "^正在重试 ([\\s\\S]+)$",
    "Mencoba ulang \u00001\u0000"
  ],
  [
    "^目标版本 ([\\s\\S]+)$",
    "Versi Tujuan \u00001\u0000"
  ],
  [
    "^设为已读([\\s\\S]*?)$",
    "Tandai Dibaca\u00001\u0000"
  ],
  [
    "^（已加载 ([\\s\\S]+?)\\/([\\s\\S]+?)）$",
    " (Dimuat \u00001\u0000/\u00002\u0000)"
  ],
  [
    "^: ([\\s\\S]+?) 个域名$",
    ": \u00001\u0000 domain"
  ],
  [
    "^已选 ([\\s\\S]+?) 项：([\\s\\S]+?)([\\s\\S]*?)$",
    "\u00001\u0000 dipilih: \u00002\u0000\u00003\u0000"
  ],
  [
    "^，失败 ([\\s\\S]+?) 个$",
    ", gagal \u00001\u0000"
  ],
  [
    "^([\\s\\S]+?)（可多选）$",
    "\u00001\u0000 (Bisa pilih banyak)"
  ],
  [
    "^已选 ([\\s\\S]+?) 项$",
    "\u00001\u0000 item dipilih"
  ],
  [
    "^已选 ([\\s\\S]+?) 项([\\s\\S]*?)$",
    "\u00001\u0000 item dipilih\u00002\u0000"
  ],
  [
    "^最新 ([\\s\\S]+?) 封$",
    "\u00001\u0000 Terbaru"
  ],
  [
    "^有效期：([\\s\\S]+)$",
    "Masa berlaku: \u00001\u0000"
  ],
  [
    "^状态码: ([\\s\\S]+)$",
    "Kode Status: \u00001\u0000"
  ],
  [
    "^([\\s\\S]+?) 个关联$",
    "\u00001\u0000 relasi"
  ],
  [
    "^([\\s\\S]+?) 个邮箱$",
    "\u00001\u0000 email"
  ],
  [
    "^([\\s\\S]+?) 分钟前$",
    "\u00001\u0000 menit lalu"
  ],
  [
    "^([\\s\\S]+?) 小时前$",
    "\u00001\u0000 jam lalu"
  ],
  [
    "^([\\s\\S]+?)分钟前$",
    "\u00001\u0000 menit lalu"
  ],
  [
    "^([\\s\\S]+?)小时前$",
    "\u00001\u0000 jam lalu"
  ],
  [
    "^排序值 ([\\s\\S]+)$",
    "Urutan \u00001\u0000"
  ],
  [
    "^示例：\\s*\\n\\s*user@example\\.com----app-password\\s*\\n\\s*user@example\\.com----app-password----([\\s\\S]+?)----([\\s\\S]+)$",
    "Contoh:\nuser@example.com----app-password\nuser@example.com----app-password----\u00001\u0000----\u00002\u0000"
  ],
  [
    "^Cloudflare 全部 · ([\\s\\S]+?) · ([\\s\\S]+)$",
    "Cloudflare Semua · \u00001\u0000 · \u00002\u0000"
  ],
  [
    "^Cloudflare 全部 · ([\\s\\S]+)$",
    "Cloudflare Semua · \u00001\u0000"
  ],
  [
    "^刷新 Token([\\s\\S]*?)$",
    "Segarkan Token\u00001\u0000"
  ],
  [
    "^第 ([\\s\\S]+?) \\/ ([\\s\\S]+?) 页$",
    "Hal \u00001\u0000 / \u00002\u0000"
  ],
  [
    "^邮件 ID：([\\s\\S]+)$",
    "ID Email: \u00001\u0000"
  ],
  [
    "^代理 \\(([\\s\\S]+?)\\)$",
    "Proksi (\u00001\u0000)"
  ],
  [
    "^删除 \\(([\\s\\S]+?)\\)$",
    "Hapus (\u00001\u0000)"
  ],
  [
    "^导出 \\(([\\s\\S]+?)\\)$",
    "Ekspor (\u00001\u0000)"
  ],
  [
    "^附件 \\(([\\s\\S]+?)\\)$",
    "Lampiran (\u00001\u0000)"
  ],
  [
    "^([\\s\\S]+?) \\(临时\\)$",
    "\u00001\u0000 (Sementara)"
  ],
  [
    "^今天 ([\\s\\S]+?):([\\s\\S]+)$",
    "Hari ini \u00001\u0000:\u00002\u0000"
  ],
  [
    "^共 ([\\s\\S]+?) 条$",
    "Total \u00001\u0000 entri"
  ],
  [
    "^昨天 ([\\s\\S]+?):([\\s\\S]+)$",
    "Kemarin \u00001\u0000:\u00002\u0000"
  ],
  [
    "^第 ([\\s\\S]+?) 个$",
    "Ke-\u00001\u0000"
  ],
  [
    "^第 ([\\s\\S]+?) 位$",
    "Posisi ke-\u00001\u0000"
  ],
  [
    "^进度 ([\\s\\S]+?)\\/([\\s\\S]+)$",
    "Progres \u00001\u0000/\u00002\u0000"
  ],
  [
    "^别名: ([\\s\\S]+?)([\\s\\S]*?)$",
    "Alias: \u00001\u0000\u00002\u0000"
  ],
  [
    "^时间：([\\s\\S]+)$",
    "Waktu: \u00001\u0000"
  ],
  [
    "^来源：([\\s\\S]+)$",
    "Sumber: \u00001\u0000"
  ],
  [
    "^渠道：([\\s\\S]+)$",
    "Kanal: \u00001\u0000"
  ],
  [
    "^版本：([\\s\\S]+)$",
    "Versi: \u00001\u0000"
  ],
  [
    "^类型: ([\\s\\S]+)$",
    "Jenis: \u00001\u0000"
  ],
  [
    "^([\\s\\S]+?) 天前$",
    "\u00001\u0000 hari lalu"
  ],
  [
    "^([\\s\\S]+?) 月前$",
    "\u00001\u0000 bulan lalu"
  ],
  [
    "^([\\s\\S]+?)为空$",
    "\u00001\u0000 kosong"
  ],
  [
    "^([\\s\\S]+?)天前$",
    "\u00001\u0000 hari lalu"
  ],
  [
    "^([\\s\\S]+?)失败$",
    "\u00001\u0000 gagal"
  ],
  [
    "^([\\s\\S]+?)成功$",
    "\u00001\u0000 berhasil"
  ],
  [
    "^全选([\\s\\S]+)$",
    "Pilih Semua \u00001\u0000"
  ],
  [
    "^确认([\\s\\S]+)$",
    "Konfirmasi \u00001\u0000"
  ],
  [
    "^选择 ([\\s\\S]+)$",
    "Pilih \u00001\u0000"
  ],
  [
    "^([\\s\\S]+?)中\\.\\.\\.$",
    "Sedang \u00001\u0000..."
  ],
  [
    "^\\/ ([\\s\\S]+?) 页$",
    "/ \u00001\u0000 hal"
  ],
  [
    "^([\\s\\S]+?) 个$",
    "\u00001\u0000 berkas"
  ],
  [
    "^无 ([\\s\\S]+)$",
    "Tanpa \u00001\u0000"
  ],
  [
    "^显示 (\\d+) \\/ (\\d+) 条规则，已选 (\\d+) 条；同一来源范围可批量编辑$",
    "Menampilkan \u00001\u0000 / \u00002\u0000 aturan · \u00003\u0000 dipilih (cakupan sumber yang sama dapat diedit massal)"
  ],
  [
    "^显示 (\\d+) \\/ (\\d+) 条规则，已选 (\\d+) 条$",
    "Menampilkan \u00001\u0000 / \u00002\u0000 aturan · \u00003\u0000 dipilih"
  ],
  [
    "^显示 (\\d+) \\/ (\\d+) (?:项|条)$",
    "Menampilkan \u00001\u0000 / \u00002\u0000 item"
  ],
  [
    "^有 ([\\s\\S]+)$",
    "Ada \u00001\u0000"
  ]
];
  var PATTERNS = [];
  (function compilePatterns() {
    for (var i = 0; i < RAW_PATTERNS.length; i++) {
      try {
        PATTERNS.push([new RegExp(RAW_PATTERNS[i][0]), RAW_PATTERNS[i][1]]);
      } catch (e) {
        // Ignore invalid pattern if any
      }
    }
  })();

  function formatPeriodTime(period, clock) {
    if (!period) return clock;
    var parts = clock.split(':');
    var h = parseInt(parts[0], 10);
    if (!isNaN(h)) {
      if ((period === '下午' || period === '晚上') && h < 12) h += 12;
      if (period === '凌晨' && h === 12) h = 0;
      parts[0] = (h < 10 ? '0' : '') + h;
      return parts.join(':');
    }
    return clock;
  }

  function translateDateExpr(core) {
    var mToday = core.match(/^(今天|昨天)\s*(?:(上午|下午|凌晨|中午|晚上)\s*)?(\d{1,2}:\d{2}(?::\d{2})?)$/);
    if (mToday) {
      var dayWord = mToday[1] === '今天' ? 'Hari ini' : 'Kemarin';
      return dayWord + ' ' + formatPeriodTime(mToday[2], mToday[3]);
    }
    var mDate = core.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日(?:\s*(?:(上午|下午|凌晨|中午|晚上)\s*)?(\d{1,2}:\d{2}(?::\d{2})?))?$/);
    if (mDate) {
      var year = mDate[1];
      var monthIdx = parseInt(mDate[2], 10) - 1;
      var day = parseInt(mDate[3], 10);
      var monthName = MONTHS_ID[monthIdx] || mDate[2];
      var base = day + ' ' + monthName + ' ' + year;
      if (mDate[5]) {
        return base + ' ' + formatPeriodTime(mDate[4], mDate[5]);
      }
      return base;
    }
    return null;
  }

  function translateCore(core, depth) {
    if (!core || !CJK_RE.test(core)) return core;
    if ((depth || 0) > 4) return core;
    var nextDepth = (depth || 0) + 1;

    // 1. Exact match
    if (Object.prototype.hasOwnProperty.call(DICT, core)) {
      return DICT[core];
    }

    // 2. Normalized whitespace match
    var norm = core.replace(/\s+/g, ' ').trim();
    if (Object.prototype.hasOwnProperty.call(NORM_DICT, norm)) {
      return NORM_DICT[norm];
    }

    // 3. Date format match (e.g. "今天 14:30", "2026年12月7日 14:30")
    var dateHit = translateDateExpr(norm);
    if (dateHit) return dateHit;

    // 4. Tree option prefix (e.g. "└─ 默认分组", "│  ├─ 子分组")
    var mTree = core.match(/^([│\u00A0\s]*(?:├─|└─)[\u00A0\s]*)(.+)$/);
    if (mTree && CJK_RE.test(mTree[2])) {
      var tTree = translateCore(mTree[2].trim(), nextDepth);
      if (tTree !== mTree[2].trim()) return mTree[1] + tTree;
    }

    // 5. Status symbol prefix (e.g. "✗ 表达式无效", "✅ 导入完成")
    var mSym = core.match(/^([✓✗✅❌⚠️⏳🔄📋📥📨🏷️💡🔐🔑🔗🎲✍️]\s+)(.+)$/);
    if (mSym && CJK_RE.test(mSym[2])) {
      var tSym = translateCore(mSym[2].trim(), nextDepth);
      if (tSym !== mSym[2].trim()) return mSym[1] + tSym;
    }

    // 6. Middle-dot composite UI badges (e.g. "中国大陆 · 启用", "需访问码 · 仅查看")
    if (core.indexOf(' · ') !== -1) {
      var segs = core.split(' · ');
      var changedSeg = false;
      for (var s = 0; s < segs.length; s++) {
        var ts = translateCore(segs[s].trim(), nextDepth);
        if (ts !== segs[s].trim()) {
          segs[s] = ts;
          changedSeg = true;
        }
      }
      if (changedSeg) return segs.join(' · ');
    }

    // 7. Common dynamic suffixes (e.g. "foo@bar.com（已停用）", "foo@bar.com（停用）", "收件箱为空")
    var mSuffix = core.match(/^([\s\S]+?)(（已停用）|（停用）|（可多选）|\s*\(临时\))$/);
    if (mSuffix) {
      var basePart = translateCore(mSuffix[1].trim(), nextDepth);
      var sufMap = {
        '（已停用）': ' (Nonaktif)',
        '（停用）': ' (Nonaktif)',
        '（可多选）': ' (Bisa pilih banyak)'
      };
      var suf = sufMap[mSuffix[2]] || ' (Sementara)';
      return basePart + suf;
    }

    // 8. Compiled dynamic template patterns
    for (var i = 0; i < PATTERNS.length; i++) {
      var m = core.match(PATTERNS[i][0]);
      if (m) {
        var tpl = PATTERNS[i][1];
        var out = tpl.replace(/\x00(\d+)\x00/g, function (_, idxStr) {
          var cap = m[parseInt(idxStr, 10)] || '';
          if (cap && CJK_RE.test(cap) && cap !== core) {
            return translateCore(cap.trim(), nextDepth);
          }
          return cap;
        });
        return out.replace(/\$\$/g, '$');
      }
    }

    // 9. Prefix + colon concatenation (e.g. "删除失败: 网络错误", "移动失败: ...")
    var mColon = core.match(/^([^:：\n]{2,30})([:：])\s*([\s\S]+)$/);
    if (mColon) {
      var pKey = mColon[1].trim();
      var pHit = PREFIX_COLON_DICT[pKey] || (Object.prototype.hasOwnProperty.call(DICT, pKey) ? DICT[pKey] : null);
      if (pHit) {
        var restPart = mColon[3].trim();
        var tRest = CJK_RE.test(restPart) ? translateCore(restPart, nextDepth) : restPart;
        return pHit + ': ' + tRest;
      }
    }

    return core;
  }

  function translateText(raw) {
    if (!raw || typeof raw !== 'string' || !CJK_RE.test(raw)) return raw;
    var m = raw.match(/^(\s*)([\s\S]*?)(\s*)$/);
    if (!m) return raw;
    var lead = m[1];
    var core = m[2];
    var trail = m[3];
    if (!core) return raw;
    var translated = translateCore(core, 0);
    if (translated === core) return raw;
    return lead + translated + trail;
  }

  function isExcludedElement(el) {
    if (!el || el.nodeType !== 1) return false;
    if (EXCLUDED_TAGS[el.tagName]) return true;
    if (el.closest && el.closest(EXCLUDED_CONTAINER_SELECTOR)) return true;
    return false;
  }

  function translateSpecialElementText(parentEl, textNode) {
    if (!parentEl || parentEl.nodeType !== 1) return false;

    // Raw email modal title: translate only UI prefix "原始邮件：", NEVER touch email subject after colon!
    if (parentEl.id === 'rawEmailTitle') {
      var val = textNode.nodeValue || '';
      if (val.trim() === '原始邮件') {
        textNode.nodeValue = val.replace('原始邮件', 'Email Mentah');
      } else if (val.indexOf('原始邮件：') === 0) {
        textNode.nodeValue = 'Email Mentah: ' + val.slice(5);
      }
      return true;
    }

    // Sender display in list & mobile inline header: ONLY translate fallback "未知发件人", never real sender names
    if (
      parentEl.classList &&
      (parentEl.classList.contains('email-from') || parentEl.classList.contains('email-detail-meta-inline__from'))
    ) {
      var sVal = (textNode.nodeValue || '').trim();
      if (sVal === '未知发件人') {
        textNode.nodeValue = textNode.nodeValue.replace('未知发件人', DICT['未知发件人']);
      }
      return true;
    }

    // Detail meta value rows (From, To, CC, Date): ONLY translate formatted date, never From/To/CC names
    if (parentEl.classList && parentEl.classList.contains('email-detail-meta-value')) {
      var dVal = (textNode.nodeValue || '').trim();
      var dHit = translateDateExpr(dVal);
      if (dHit) {
        textNode.nodeValue = dHit;
      }
      return true;
    }

    return false;
  }

  function processTextNode(textNode) {
    var raw = textNode.nodeValue;
    if (!raw || !CJK_RE.test(raw)) return;
    var parent = textNode.parentElement;
    if (!parent) return;
    if (isExcludedElement(parent)) return;
    if (translateSpecialElementText(parent, textNode)) return;

    var next = translateText(raw);
    if (next !== raw) {
      textNode.nodeValue = next;
    }
  }

  function processElementAttributes(el) {
    if (!el || el.nodeType !== 1) return;
    if (el.tagName === 'IFRAME' || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
    if (el.closest && el.closest(EXCLUDED_CONTAINER_SELECTOR)) return;

    // Special guard for .email-from title attribute: only translate fallback "未知发件人"
    if (el.classList && el.classList.contains('email-from')) {
      var ft = el.getAttribute('title');
      if (ft && ft.trim() === '未知发件人') {
        el.setAttribute('title', DICT['未知发件人']);
      }
      return;
    }

    for (var i = 0; i < TRANSLATABLE_ATTRS.length; i++) {
      var attr = TRANSLATABLE_ATTRS[i];
      if (el.hasAttribute(attr)) {
        var val = el.getAttribute(attr);
        if (val && CJK_RE.test(val)) {
          var next = translateText(val);
          if (next !== val) {
            el.setAttribute(attr, next);
          }
        }
      }
    }

    if (el.tagName === 'INPUT') {
      var type = (el.getAttribute('type') || '').toLowerCase();
      if (type === 'button' || type === 'submit' || type === 'reset') {
        var v = el.value;
        if (v && CJK_RE.test(v)) {
          var nv = translateText(v);
          if (nv !== v) el.value = nv;
        }
      }
    }
  }

  function translateSubtree(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      processTextNode(root);
      return;
    }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    var isSingleElem = root.nodeType === 1;
    if (isSingleElem) {
      var tag = root.tagName;
      if (tag === 'svg' || tag === 'SVG' || tag === 'PATH' || tag === 'path' || tag === 'CIRCLE' || tag === 'LINE' || tag === 'RECT' || tag === 'POLYLINE') {
        return;
      }
      if (isExcludedElement(root)) {
        // Still allow placeholder/title translation on standalone TEXTAREA (e.g. #globalSearch)
        if (tag === 'TEXTAREA' && !(root.closest && root.closest(EXCLUDED_CONTAINER_SELECTOR))) {
          processElementAttributes(root);
        }
        return;
      }
      processElementAttributes(root);
      // Fast path: leaf elements with no child elements don't need expensive querySelectorAll
      if (!root.firstElementChild) {
        if (root.firstChild && root.firstChild.nodeType === 3) {
          processTextNode(root.firstChild);
        }
        return;
      }
    }

    // Translate attributes on descendants
    if (root.querySelectorAll) {
      var attrEls = root.querySelectorAll('[placeholder],[title],[aria-label],[data-default-label],[data-unavailable-label],input[type="button"],input[type="submit"]');
      for (var i = 0; i < attrEls.length; i++) {
        processElementAttributes(attrEls[i]);
      }
    }

    // Walk text nodes using TreeWalker
    var walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: function (node) {
          if (!node.nodeValue || !CJK_RE.test(node.nodeValue)) {
            return NodeFilter.FILTER_SKIP;
          }
          var p = node.parentElement;
          if (!p || isExcludedElement(p)) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    var batch = [];
    var cur;
    while ((cur = walker.nextNode())) {
      batch.push(cur);
    }
    for (var j = 0; j < batch.length; j++) {
      processTextNode(batch[j]);
    }
  }

  function translateDocumentMeta() {
    if (document.documentElement && document.documentElement.lang !== 'id') {
      document.documentElement.lang = 'id';
    }
    if (document.title && CJK_RE.test(document.title)) {
      var nextTitle = translateText(document.title);
      if (nextTitle !== document.title) {
        document.title = nextTitle;
      }
    }
  }

  function injectCssOverrides() {
    if (!document.head || document.getElementById('outlook-lang-id-style')) return;
    var style = document.createElement('style');
    style.id = 'outlook-lang-id-style';
    style.textContent =
      '.email-detail-meta-collapsible__summary::after { content: "Bentangkan" !important; }' +
      '.email-detail-meta-collapsible[open] .email-detail-meta-collapsible__summary::after { content: "Ciutkan" !important; }';
    document.head.appendChild(style);
  }

  var observerStarted = false;

  function startObserver() {
    if (observerStarted || typeof MutationObserver === 'undefined') return;
    observerStarted = true;
    var observer = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.type === 'characterData') {
          processTextNode(m.target);
        } else if (m.type === 'attributes') {
          processElementAttributes(m.target);
        } else if (m.type === 'childList') {
          if (m.target && m.target.nodeName === 'TITLE') {
            translateDocumentMeta();
          }
          var added = m.addedNodes;
          for (var j = 0; j < added.length; j++) {
            var node = added[j];
            if (node.nodeType === 3) {
              processTextNode(node);
            } else if (node.nodeType === 1) {
              translateSubtree(node);
            }
          }
        }
      }
    });

    observer.observe(document.documentElement || document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: TRANSLATABLE_ATTRS
    });
  }

  function init() {
    injectCssOverrides();
    translateDocumentMeta();
    translateSubtree(document.body || document.documentElement);
    startObserver();
  }

  // Expose helper for diagnostics / unit tests without leaking any app state
  window.__OUTLOOK_LANG_ID__ = {
    translateText: translateText,
    translateSubtree: translateSubtree,
    dictSize: Object.keys(DICT).length,
    patternCount: PATTERNS.length
  };

  if (typeof document !== 'undefined') {
    injectCssOverrides();
    translateDocumentMeta();
    startObserver();
    if (document.body) {
      translateSubtree(document.body);
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
      init();
    }
  }
})();
