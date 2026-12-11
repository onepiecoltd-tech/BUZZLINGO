(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.Buzz = root.Buzz || {}).Connections = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function endpoint(value) {
    if (typeof value !== 'string' || !value.trim()) return '';
    try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && !u.search && !u.hash ? u.href : ''; } catch (_) { return ''; }
  }

  function bindCopy(button, field, status, clipboard, success) {
    button.onclick = async () => {
      const value = field.value;
      if (!value) return;
      try {
        await clipboard.writeText(value);
        if (value === field.value) status.textContent = success;
      } catch (_) {
        if (value !== field.value) return;
        field.focus(); field.select(); status.textContent = 'Hãy sao chép phần đang được chọn.';
      }
    };
  }

  function mount(config, document, clipboard) {
    const url = endpoint(config.mcpEndpoint), address = document.querySelector('#mcpAddress'), status = document.querySelector('#mcpStatus'), copy = document.querySelector('#copyMcp');
    address.value = url; copy.disabled = !url;
    status.textContent = url ? 'Sao chép địa chỉ, thêm kết nối rồi thử yêu cầu một bài học.' : 'Kết nối hiện chưa khả dụng.';
    bindCopy(copy, address, status, clipboard, 'Đã sao chép địa chỉ MCP.');
  }

  const providers = {
    chatgpt: { title: 'ChatGPT', url: 'https://chatgpt.com/', mcp: true,
      how: 'Gửi lời nhắc rồi bấm nút hình sóng âm bên phải ô chat để mở Voice trong cùng cuộc trò chuyện. Khi Voice mở, nói “Đọc lại câu mở đầu giúp tôi”.',
      setup: 'Trong ChatGPT, mở phần Plugins hoặc Apps, thêm MCP tùy chỉnh và dán địa chỉ bên dưới. Quyền thêm hoặc sử dụng công cụ tùy theo gói và workspace.' },
    claude: { title: 'Claude', url: 'https://claude.ai/', mcp: true,
      how: 'Dán lời nhắc vào Claude rồi bấm biểu tượng sóng âm trong cùng cuộc trò chuyện. Claude Voice có thể dùng các công cụ đã kết nối.',
      setup: 'Trong Claude, vào Customize → Connectors, thêm custom Web connector và dán địa chỉ bên dưới.' },
    gemini: { title: 'Gemini', url: 'https://gemini.google.com/', mcp: false,
      how: 'Dán lời nhắc vào Gemini. Trên điện thoại, bật Live trong cùng cuộc trò chuyện và trả lời câu mở đầu bằng tiếng Trung.',
      setup: 'Ở Việt Nam, hãy dùng lời nhắc ở trên. Google hiện chỉ mở custom apps cho tài khoản Google cá nhân đủ điều kiện tại Mỹ, từ 18 tuổi, bật History và dùng tiếng Anh. Có thể thêm địa chỉ trong Settings → Connected Apps trên web để dùng trong chat văn bản.' },
  };

  function mountVoice(document, clipboard, voice, config) {
    const get = id => document.querySelector('#' + id);
    const level = get('voiceLevel'), provider = get('voiceProvider'), field = get('voicePrompt');
    const status = get('voiceStatus'), link = get('openVoice');
    for (let n = 1; n <= 9; n++) {
      const option = document.createElement('option');
      option.value = String(n); option.textContent = `HSK ${n} · ${voice.scenario(n).title}`;
      level.appendChild(option);
    }
    function update() {
      const s = voice.scenario(Number(level.value)), service = providers[provider.value];
      get('voiceGoal').textContent = `Bạn là ${s.learner}. ${s.goal}`;
      get('voiceHow').textContent = service.how;
      get('connectorSetup').textContent = service.setup;
      field.value = voice.prompt(s, service.mcp && !!endpoint(config.mcpEndpoint));
      link.href = service.url; link.textContent = 'Mở ' + service.title + ' ↗';
      status.textContent = '';
    }
    provider.onchange = level.onchange = update;
    bindCopy(get('copyVoice'), field, status, clipboard, 'Đã sao chép. Dán lời nhắc vào cuộc trò chuyện đã chọn.');
    return preferred => {
      level.value = voice.scenario(Number(preferred)) ? String(Number(preferred)) : '1';
      update();
    };
  }
  function mountTutor(doc, clipboard, tutor, config) {
    const get = id => doc.getElementById(id);
    const select = get('tutorLesson'), level = get('tutorLevel');
    function option(value, label) {
      const node = doc.createElement('option');
      node.value = String(value);
      node.textContent = label;
      return node;
    }
    for (const band of new Set(tutor.lessons.map(lesson => lesson.level))) {
      level.appendChild(option(band, band ? 'HSK ' + band : 'Bắt đầu từ số 0'));
    }
    function updateLessons() {
      select.replaceChildren(...tutor.lessons.filter(lesson => lesson.level === Number(level.value))
        .map(lesson => option(lesson.id, lesson.title)));
      update();
    }
    function update() {
      const lesson = tutor.lessons.find(l => l.id === select.value);
      get('tutorGoal').textContent = lesson.place + ' · ' + lesson.goal;
      get('tutorCheckpoint').hidden = !lesson.checkpoint;
      get('tutorExample').textContent = lesson.model;
      get('tutorSpokenPrompt').textContent =
        'Blu ơi, dùng BUZZLINGO dạy tôi bài ' + (lesson.level ? 'HSK ' + lesson.level + ' ' : '') +
        '“' + lesson.title + '”. Đọc mẫu chậm rồi đợi tôi nói lại nhé.';
      get('tutorPrompt').value = tutor.invitation(lesson);
      get('tutorStatus').textContent = '';
    }
    select.onchange = update;
    level.onchange = updateLessons;
    updateLessons();
    const address = get('tutorEndpoint');
    address.value = endpoint(config.mcpEndpoint);
    get('copyTutorEndpoint').disabled = !address.value;
    bindCopy(get('copyTutor'), get('tutorPrompt'), get('tutorStatus'), clipboard, 'Đã sao chép lời mời.');
    bindCopy(get('copyTutorEndpoint'), address, get('tutorEndpointStatus'), clipboard, 'Đã sao chép địa chỉ MCP.');
  }
  return { endpoint, mount, mountVoice, mountTutor };
});
