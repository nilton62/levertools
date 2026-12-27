function handler(event) {
  var request = event.request;
  var uri = request.uri;
  var lower = uri.toLowerCase();

  // Reject path traversal / malformed paths (400) before any cache lookup.
  if (
    uri.indexOf('\\') !== -1 ||
    uri.indexOf('//') !== -1 ||
    lower.indexOf('%2e') !== -1 ||
    lower.indexOf('%2f') !== -1 ||
    lower.indexOf('%5c') !== -1 ||
    lower.indexOf('%00') !== -1
  ) {
    return { statusCode: 400, statusDescription: 'Bad Request' };
  }

  var segments = uri.split('/');
  for (var i = 0; i < segments.length; i++) {
    if (segments[i] === '..' || segments[i] === '.') {
      return { statusCode: 400, statusDescription: 'Bad Request' };
    }
  }

  var headers = request.headers || {};
  var hostHeader = headers.host || headers.Host;
  var host = hostHeader ? String(hostHeader.value).toLowerCase() : '';
  if (host.indexOf(':') !== -1) {
    host = host.split(':')[0];
  }

  var platformSuffix = '${platform_suffix}';
  var platformApex = platformSuffix.substring(1);
  var isPlatform = host === platformApex || endsWith(host, platformSuffix);
  var isWellKnown = uri.indexOf('/.well-known/') === 0;

  // Custom apex domains always redirect 301 to the canonical www host,
  // preserving path and query string. Platform subdomains never redirect.
  if (host && !isPlatform && !isWellKnown && !startsWith(host, 'www.')) {
    return {
      statusCode: 301,
      statusDescription: 'Moved Permanently',
      headers: {
        location: {
          value: 'https://www.' + host + uri + buildQueryString(request.querystring)
        }
      }
    };
  }

  if (isWellKnown || startsWith(uri, '/assets/')) {
    return request;
  }

  // Las landings multipaso usan enlaces ?step=N; se traducen a /step-N/index.html
  // para servirlos desde S3 (la cache policy ignora query strings).
  var stepEntry = request.querystring && request.querystring.step;
  var stepValue = '';
  if (stepEntry && !stepEntry.multiValue && stepEntry.value !== undefined) {
    stepValue = String(stepEntry.value);
  }
  if (/^[0-9]+$/.test(stepValue)) {
    var stepNumber = parseInt(stepValue, 10);
    if (stepNumber >= 1) {
      // Conserva el prefijo del funnel (p. ej. /funnel1/?step=2 -> /funnel1/step-2/index.html).
      var base = uri
        .replace(/\/index\.html$/i, '')
        .replace(/\/step-[0-9]+\/?$/i, '')
        .replace(/\/+$/, '');
      if (base === '/') base = '';
      if (stepNumber > 1) {
        request.uri = base + '/step-' + stepNumber + '/index.html';
      } else {
        request.uri = base + '/index.html';
      }
      return request;
    }
  }

  if (uri === '/') {
    request.uri = '/index.html';
  } else if (endsWith(uri, '/')) {
    request.uri = uri + 'index.html';
  } else {
    var lastSegment = uri.substring(uri.lastIndexOf('/') + 1);
    if (lastSegment.indexOf('.') === -1) {
      request.uri = uri + '/index.html';
    }
  }

  return request;
}

function startsWith(value, prefix) {
  return value.substring(0, prefix.length) === prefix;
}

function endsWith(value, suffix) {
  return suffix.length <= value.length && value.substring(value.length - suffix.length) === suffix;
}

function buildQueryString(querystring) {
  if (!querystring) {
    return '';
  }
  var parts = [];
  var keys = Object.keys(querystring);
  for (var i = 0; i < keys.length; i++) {
    var key = keys[i];
    var entry = querystring[key];
    if (entry && entry.multiValue) {
      for (var j = 0; j < entry.multiValue.length; j++) {
        var mv = entry.multiValue[j];
        parts.push(mv.key + '=' + mv.value);
      }
    } else if (entry && entry.value !== undefined) {
      parts.push(key + '=' + entry.value);
    }
  }
  return parts.length ? '?' + parts.join('&') : '';
}
