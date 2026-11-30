(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.Buzz = root.Buzz || {}).Connections = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function endpoint(value) {
    if (typeof value !== 'string' || !value.trim()) return '';
    try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && !u.search && !u.hash ? u.href : ''; } catch (_) { return ''; }
  }
  function mount(config, document, clipboard) {
    const url = endpoint(config.mcpEndpoint), address = document.querySelector('#mcpAddress'), status = document.querySelector('#mcpStatus'), copy = document.querySelector('#copyMcp');
    address.value = url; copy.disabled = !url;
    status.textContent = url ? 'Địa chỉ đã được cấu hình. Thêm vào dịch vụ rồi thử lấy bài học để xác nhận kết nối.' : 'Connector chưa được triển khai và cấu hình. Chưa thể kết nối bằng màn hình này.';
    copy.onclick = async () => {
      if (!url) return;
      try { if (!clipboard?.writeText) throw Error('clipboard unavailable'); await clipboard.writeText(url); status.textContent = 'Đã sao chép địa chỉ. Dán vào màn hình thêm connector.'; }
      catch (_) { address.focus(); address.select(); status.textContent = 'Hãy sao chép địa chỉ đang được chọn rồi dán vào dịch vụ.'; }
    };
  }
  return { endpoint, mount };
});
