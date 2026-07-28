// ==UserScript==
// @name         Linux.do 文章屏蔽器
// @namespace    https://linux.do/
// @version      0.3.1
// @description  根据主题、分类、标签及标题意图过滤 Linux.do 首屏及后续加载的广告推广内容
// @match        https://linux.do/*
// @run-at       document-start
// @sandbox      raw
// @grant        none
// @noframes
// @downloadURL https://update.greasyfork.org/scripts/587100/Linuxdo%20%E6%AD%BB%F0%9F%90%8E%E6%96%87%E7%AB%A0%E5%B1%8F%E8%94%BD%E5%99%A8.user.js
// @updateURL https://update.greasyfork.org/scripts/587100/Linuxdo%20%E6%AD%BB%F0%9F%90%8E%E6%96%87%E7%AB%A0%E5%B1%8F%E8%94%BD%E5%99%A8.meta.js
// ==/UserScript==

(() => {
  'use strict';

  const DEBUG = false;

  function log(...args) {
    if (DEBUG) {
      console.debug('[Linux.do Topic Filter]', ...args);
    }
  }

  function normalizeText(value) {
    return String(value ?? '')
      .normalize('NFKC')
      .toLowerCase();
  }

  /**
   * 优先使用 Discourse 提供的结构化信息。ID 不受站点语言或标题变化影响；
   * 标签比标题中的单个词更能准确表达作者发帖意图。
   */
  const BLOCKED_TOPIC_IDS = new Set([
    847468, // 《秘密花园园丁邀请函》
    482293, // 请不要把互联网上的戾气带来这里！
  ]);
  const BLOCKED_CATEGORY_IDS = new Set([
    36, // 福利羊毛（父分类）
    60, // 福利羊毛 / Lv1
    61, // 福利羊毛 / Lv2
  ]);
  const BLOCKED_TAGS = [
    '高级推广',
    '公益推广',
    '中转站',
    '福利羊毛',
    '抽奖',
    '薅羊毛',
  ].map(normalizeText);

  /**
   * 这些短语本身已经能高置信度表达促销、赠送或账号交易意图。
   * 刻意不使用「key」「注册」「免费」「机场」等单字/宽泛词，避免把技术讨论误删。
   */
  const BLOCKED_TITLE_PHRASES = [
    '富可敌国',
    '公益站',
    '公益中转',
    '中转站',
    '兑换码',
    '优惠码',
    '注册码',
    '邀请码',
    '激活码',
    '现金红包',
    '免费发放',
    '免费领取',
    '免费机场',
    '成品号',
    '代充',
    '注册送',
    '评论送',
    '回复送',
    '留言送',
    '加群送',
    '送会员',
    '直接开送',
    '抽奖',
    '福利',
    '薅羊毛',
    '白嫖',
    '合作价',
    '特惠',
  ]
    .map(normalizeText)
    .filter(Boolean);

  /**
   * 语义信号按「利益」「商品」「行动号召」「商业动作」分组。标题同时命中
   * 两组才过滤，既能识别换一种说法的推广，也不会因为一个宽泛词就误删。
   */
  const TITLE_SIGNAL_GROUPS = [
    {
      label: '利益诱因',
      pattern:
        /免费|限免|特价|低至|折扣|优惠|赠送|开送|返现|红包|羊毛|白嫖|用不完/,
    },
    {
      label: '推广商品',
      pattern:
        /会员|账号|成品号|额度|密钥|\bkey\b|机场|节点|中转|api\s*(?:站|服务)|套餐|兑换码|优惠码|注册码|邀请码|激活码/,
    },
    {
      label: '行动号召',
      pattern:
        /注册|评论|回复|留言|自取|领取|加群|进群|私聊|邀请|先到先得/,
    },
    {
      label: '商业动作',
      pattern:
        /上架|补货|开售|试营业|推广|合作价|余额充值|代充|售后|渠道月卡/,
    },
  ];

  const HIGH_CONFIDENCE_TITLE_PATTERNS = [
    {
      label: '金额或额度赠送',
      pattern:
        /(?:送|赠|返)\s*\d+(?:\.\d+)?\s*(?:刀|美元|元|u|usd|rmb|credits?|积分|额度)/,
    },
    {
      label: '参与后领取',
      pattern:
        /(?:注册|评论|回复|留言|加群|进群|邀请).{0,12}(?:送|赠|领|返)/,
    },
    {
      label: '服务促销',
      pattern:
        /(?:免费|限免|特价|低至|折扣).{0,16}(?:套餐|会员|账号|成品号|额度|key|密钥|机场|节点|中转|api\s*(?:站|服务))/,
    },
  ];

  function normalizeTags(tags) {
    if (!Array.isArray(tags)) {
      return [];
    }

    return tags
      .map((tag) =>
        normalizeText(
          typeof tag === 'string'
            ? tag
            : tag?.name ?? tag?.id ?? tag?.text ?? '',
        ),
      )
      .filter(Boolean);
  }

  /**
   * 返回可解释的判定结果，日志和测试可以看到具体命中原因。
   */
  function classifyTopic(topic) {
    const reasons = [];
    const topicId = Number(topic?.id ?? topic?.topic_id);
    const categoryId = Number(
      topic?.category_id ?? topic?.categoryId,
    );
    const title = normalizeText(
      topic?.title ?? topic?.fancy_title ?? '',
    );
    const tags = normalizeTags(topic?.tags);

    if (BLOCKED_TOPIC_IDS.has(topicId)) {
      reasons.push(`固定主题 #${topicId}`);
    }

    if (BLOCKED_CATEGORY_IDS.has(categoryId)) {
      reasons.push(`屏蔽分类 #${categoryId}`);
    }

    const matchedTags = BLOCKED_TAGS.filter((tag) =>
      tags.includes(tag),
    );

    if (matchedTags.length > 0) {
      reasons.push(`推广标签：${matchedTags.join('、')}`);
    }

    const matchedPhrase = BLOCKED_TITLE_PHRASES.find((phrase) =>
      title.includes(phrase),
    );

    if (matchedPhrase) {
      reasons.push(`标题短语：${matchedPhrase}`);
    }

    const highConfidenceMatch =
      HIGH_CONFIDENCE_TITLE_PATTERNS.find(({ pattern }) =>
        pattern.test(title),
      );

    if (highConfidenceMatch) {
      reasons.push(`标题意图：${highConfidenceMatch.label}`);
    }

    const matchedSignalGroups = TITLE_SIGNAL_GROUPS.filter(
      ({ pattern }) => pattern.test(title),
    ).map(({ label }) => label);

    if (matchedSignalGroups.length >= 2) {
      reasons.push(
        `组合语义：${matchedSignalGroups.join(' + ')}`,
      );
    }

    return {
      blocked: reasons.length > 0,
      reasons,
    };
  }

  // 允许直接用 Node.js 对真实判定函数做回归测试，不进入浏览器安装流程。
  if (typeof window === 'undefined') {
    module.exports = {
      classifyTopic,
      filterTopicJSON,
      normalizeText,
    };
    return;
  }

  const xhrMeta = new WeakMap();

  /**
   * 匹配 Linux.do 的 JSON 接口。列表路由不只有 /latest.json，分类、标签、
   * 未读列表等路由也会返回 topic_list，因此先按同源 .json 识别，再检查数据结构。
   */
  function isTargetRequest(input) {
    try {
      const url = new URL(
        input instanceof Request ? input.url : String(input),
        location.href,
      );

      return (
        url.origin === 'https://linux.do' &&
        url.pathname.endsWith('.json')
      );
    } catch {
      return false;
    }
  }

  /**
   * 就地过滤 topic_list.topics，并返回原对象。
   */
  function filterTopicJSON(json) {
    const topics = json?.topic_list?.topics;

    if (!Array.isArray(topics)) {
      return json;
    }

    const before = topics.length;

    json.topic_list.topics = topics.filter((topic) => {
      const decision = classifyTopic(topic);

      if (!decision.blocked) {
        return true;
      }

      log(
        '已过滤文章：',
        topic?.title,
        '原因：',
        decision.reasons.join('；'),
      );

      return false;
    });

    log(
      `文章数量：${before} -> ${json.topic_list.topics.length}`,
    );

    return json;
  }

  function filterJSONText(text) {
    const json = JSON.parse(text);
    const filteredJSON = filterTopicJSON(json);

    return {
      json: filteredJSON,
      text: JSON.stringify(filteredJSON),
    };
  }

  /**
   * 过滤 Discourse 首屏 SSR 预加载数据。
   *
   * #data-preloaded 的 data-preloaded 是第一层 JSON；其中 topic_list 的值
   * 仍是一段字符串化 JSON。Discourse 主模块启动时会读取并逐项 JSON.parse，
   * 因此写回时必须保留这种双层字符串结构。
   */
  function installSSRPreloadedFilter() {
    const processedElements = new WeakSet();

    function filterPreloadedElement(element) {
      if (
        !(element instanceof Element) ||
        element.id !== 'data-preloaded' ||
        processedElements.has(element)
      ) {
        return false;
      }

      // 找到目标节点后只尝试一次，避免异常页面让观察器长期工作。
      processedElements.add(element);

      const rawPreloaded = element.getAttribute('data-preloaded');

      if (!rawPreloaded) {
        return true;
      }

      try {
        const preloaded = JSON.parse(rawPreloaded);
        const storedTopicList = preloaded.topic_list;

        if (!storedTopicList) {
          return true;
        }

        const topicPayload =
          typeof storedTopicList === 'string'
            ? JSON.parse(storedTopicList)
            : storedTopicList;
        const topics = topicPayload?.topic_list?.topics;

        if (!Array.isArray(topics)) {
          return true;
        }

        const before = topics.length;

        filterTopicJSON(topicPayload);

        const after = topicPayload.topic_list.topics.length;

        // 当前 Discourse 要求外层每个值都是字符串；兼容其他结构时仍保留原类型。
        preloaded.topic_list =
          typeof storedTopicList === 'string'
            ? JSON.stringify(topicPayload)
            : topicPayload;

        element.setAttribute(
          'data-preloaded',
          JSON.stringify(preloaded),
        );

        log(`SSR 首屏文章数量：${before} -> ${after}`);
      } catch (error) {
        console.warn(
          '[Linux.do Topic Filter] SSR 预加载数据过滤失败：',
          error,
        );
      }

      // true 表示已经找到并处理过目标节点，即使内容不需要过滤或解析失败。
      return true;
    }

    function findAndFilter(node) {
      if (!(node instanceof Element)) {
        return false;
      }

      if (node.matches('#data-preloaded[data-preloaded]')) {
        return filterPreloadedElement(node);
      }

      const nested = node.querySelector(
        '#data-preloaded[data-preloaded]',
      );

      return nested ? filterPreloadedElement(nested) : false;
    }

    // 某些脚本管理器注入稍晚，先处理已经存在的节点。
    const existing = document.querySelector(
      '#data-preloaded[data-preloaded]',
    );

    if (existing && filterPreloadedElement(existing)) {
      return;
    }

    // document-start 时节点通常尚未解析，等待 HTML 解析器插入该节点。
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (findAndFilter(node)) {
            observer.disconnect();
            return;
          }
        }
      }
    });

    observer.observe(document, {
      childList: true,
      subtree: true,
    });
  }

  // 必须先安装首屏监听，尽量赶在 Discourse 主模块读取预加载数据之前。
  installSSRPreloadedFilter();

  /**
   * DOM 兜底：Discourse 可能从客户端缓存恢复列表，或者在脚本管理器注入前
   * 已经消费了预加载数据。此时网络拦截来不及生效，直接隐藏已经渲染的主题。
   */
  const TOPIC_ELEMENT_SELECTOR =
    '.topic-list-item[data-topic-id]';

  function topicFromElement(element) {
    const titleElement = element.querySelector(
      'a.raw-topic-link[data-topic-id], a[data-topic-id][href^="/t/"]',
    );
    const categoryElement = element.querySelector(
      '[data-category-id]',
    );
    const tagElements = element.querySelectorAll(
      '[data-tag-name]',
    );

    return {
      id: Number(
        element.getAttribute('data-topic-id') ??
          titleElement?.getAttribute('data-topic-id'),
      ),
      category_id: Number(
        categoryElement?.getAttribute('data-category-id'),
      ),
      tags: Array.from(tagElements, (tag) =>
        tag.getAttribute('data-tag-name'),
      ),
      title: titleElement?.textContent ?? '',
    };
  }

  function filterTopicElement(element) {
    const topic = topicFromElement(element);
    const decision = classifyTopic(topic);
    const wasHidden =
      element.dataset.linuxDoTopicFilterHidden === 'true';

    if (decision.blocked) {
      element.dataset.linuxDoTopicFilterHidden = 'true';
      element.style.setProperty('display', 'none', 'important');

      if (!wasHidden) {
        log(
          '已隐藏渲染文章：',
          topic.title,
          '原因：',
          decision.reasons.join('；'),
        );
      }

      return;
    }

    // 兼容框架复用同一个列表节点显示其他主题的情况。
    if (wasHidden) {
      delete element.dataset.linuxDoTopicFilterHidden;
      element.style.removeProperty('display');
    }
  }

  function filterTopicElements(root) {
    const elements = [];

    if (
      root instanceof Element &&
      root.matches(TOPIC_ELEMENT_SELECTOR)
    ) {
      elements.push(root);
    }

    if (typeof root.querySelectorAll === 'function') {
      elements.push(
        ...root.querySelectorAll(TOPIC_ELEMENT_SELECTOR),
      );
    }

    for (const element of new Set(elements)) {
      filterTopicElement(element);
    }
  }

  function installDOMFallbackFilter() {
    let scanScheduled = false;

    function scheduleScan() {
      if (scanScheduled) {
        return;
      }

      scanScheduled = true;
      Promise.resolve().then(() => {
        scanScheduled = false;
        filterTopicElements(document);
      });
    }

    const observer = new MutationObserver(scheduleScan);

    observer.observe(document, {
      childList: true,
      subtree: true,
    });

    scheduleScan();
  }

  installDOMFallbackFilter();

  function createFilteredResponse(originalResponse, filteredText) {
    const headers = new Headers(originalResponse.headers);

    headers.delete('content-length');
    headers.delete('content-encoding');
    headers.delete('etag');
    headers.set(
      'content-type',
      'application/json; charset=utf-8',
    );

    const response = new Response(filteredText, {
      status: originalResponse.status,
      statusText: originalResponse.statusText,
      headers,
    });

    // 尽量保留网页可能读取的响应属性。
    for (const property of ['url', 'redirected', 'type']) {
      try {
        Object.defineProperty(response, property, {
          configurable: true,
          value: originalResponse[property],
        });
      } catch {
        // 不影响主要功能。
      }
    }

    return response;
  }

  /**
   * 拦截 fetch 请求。
   */
  const nativeFetch = window.fetch;

  window.fetch = async function (...args) {
    const response = await nativeFetch.apply(this, args);

    if (!isTargetRequest(args[0])) {
      return response;
    }

    try {
      const originalText = await response.clone().text();
      const { text } = filterJSONText(originalText);

      return createFilteredResponse(response, text);
    } catch (error) {
      console.warn(
        '[Linux.do Topic Filter] fetch 过滤失败，返回原始响应：',
        error,
      );

      return response;
    }
  };

  /**
   * 拦截 XMLHttpRequest 请求。
   */
  const xhrPrototype = XMLHttpRequest.prototype;
  const nativeOpen = xhrPrototype.open;
  const responseDescriptor = Object.getOwnPropertyDescriptor(
    xhrPrototype,
    'response',
  );
  const responseTextDescriptor = Object.getOwnPropertyDescriptor(
    xhrPrototype,
    'responseText',
  );

  xhrPrototype.open = function (method, url) {
    try {
      xhrMeta.set(this, {
        url: new URL(String(url), location.href).href,
        filteredJSON: undefined,
        filteredText: undefined,
        ready: false,
      });
    } catch {
      xhrMeta.set(this, {
        url: String(url),
        filteredJSON: undefined,
        filteredText: undefined,
        ready: false,
      });
    }

    return nativeOpen.apply(this, arguments);
  };

  function getFilteredXHRPayload(xhr) {
    const meta = xhrMeta.get(xhr);

    if (
      !meta ||
      xhr.readyState !== XMLHttpRequest.DONE ||
      !isTargetRequest(meta.url)
    ) {
      return null;
    }

    if (meta.ready) {
      return meta;
    }

    try {
      if (xhr.responseType === 'json') {
        const originalJSON = responseDescriptor.get.call(xhr);
        const filteredJSON = filterTopicJSON(originalJSON);

        meta.filteredJSON = filteredJSON;
        meta.filteredText = JSON.stringify(filteredJSON);
      } else {
        const originalText = responseTextDescriptor.get.call(xhr);
        const filtered = filterJSONText(originalText);

        meta.filteredJSON = filtered.json;
        meta.filteredText = filtered.text;
      }

      meta.ready = true;
      return meta;
    } catch (error) {
      console.warn(
        '[Linux.do Topic Filter] XHR 过滤失败，返回原始响应：',
        error,
      );

      return null;
    }
  }

  if (
    responseTextDescriptor?.get &&
    responseTextDescriptor.configurable
  ) {
    Object.defineProperty(xhrPrototype, 'responseText', {
      configurable: true,
      enumerable: responseTextDescriptor.enumerable,

      get() {
        const payload = getFilteredXHRPayload(this);

        if (
          payload &&
          (this.responseType === '' || this.responseType === 'text')
        ) {
          return payload.filteredText;
        }

        return responseTextDescriptor.get.call(this);
      },
    });
  }

  if (
    responseDescriptor?.get &&
    responseDescriptor.configurable
  ) {
    Object.defineProperty(xhrPrototype, 'response', {
      configurable: true,
      enumerable: responseDescriptor.enumerable,

      get() {
        const payload = getFilteredXHRPayload(this);

        if (payload) {
          if (this.responseType === 'json') {
            return payload.filteredJSON;
          }

          if (
            this.responseType === '' ||
            this.responseType === 'text'
          ) {
            return payload.filteredText;
          }
        }

        return responseDescriptor.get.call(this);
      },
    });
  }

  log('脚本已安装，正在过滤首屏及后续主题列表');
})();
