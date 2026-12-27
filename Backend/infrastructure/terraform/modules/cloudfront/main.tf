locals {
  name_prefix = "${var.project}-${var.environment}"
  common_tags = merge(var.tags, {
    Component = "cloudfront-saas"
  })
}

resource "aws_cloudfront_origin_access_control" "this" {
  name                              = "lt-prod-oac"
  description                       = "OAC para los buckets S3 de LeverTools (funnels y assets)"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_cloudfront_cache_policy" "html" {
  name        = "lt-html"
  comment     = "HTML y rutas de funnel: TTL corto, sin cookies/headers/query, gzip+brotli"
  min_ttl     = 0
  default_ttl = 60
  max_ttl     = 300

  parameters_in_cache_key_and_forwarded_to_origin {
    enable_accept_encoding_brotli = true
    enable_accept_encoding_gzip   = true

    cookies_config {
      cookie_behavior = "none"
    }
    headers_config {
      header_behavior = "none"
    }
    query_strings_config {
      query_string_behavior = "none"
    }
  }
}

resource "aws_cloudfront_cache_policy" "assets" {
  name        = "lt-assets"
  comment     = "Assets versionados: TTL largo según Cache-Control, sin cookies/headers/query, gzip+brotli"
  min_ttl     = 0
  default_ttl = 86400
  max_ttl     = 31536000

  parameters_in_cache_key_and_forwarded_to_origin {
    enable_accept_encoding_brotli = true
    enable_accept_encoding_gzip   = true

    cookies_config {
      cookie_behavior = "none"
    }
    headers_config {
      header_behavior = "none"
    }
    query_strings_config {
      query_string_behavior = "none"
    }
  }
}

resource "aws_cloudfront_response_headers_policy" "security" {
  name    = "lt-security-headers"
  comment = "Cabeceras de seguridad base para landings publicadas"

  security_headers_config {
    strict_transport_security {
      access_control_max_age_sec = 63072000
      include_subdomains         = true
      preload                    = false
      override                   = true
    }
    content_type_options {
      override = true
    }
    frame_options {
      frame_option = "SAMEORIGIN"
      override     = true
    }
    referrer_policy {
      referrer_policy = "strict-origin-when-cross-origin"
      override        = true
    }
    content_security_policy {
      content_security_policy = "default-src 'self' https: data: blob:; script-src 'self' 'unsafe-inline' https://connect.facebook.net; style-src 'self' 'unsafe-inline' https:; img-src 'self' data: blob: https:; font-src 'self' data: https:; connect-src 'self' https:; frame-ancestors 'self'"
      override                = true
    }
  }
}

resource "aws_cloudfront_function" "path_rewrite" {
  name    = "lt-path-rewrite"
  runtime = "cloudfront-js-2.0"
  comment = "Normaliza rutas HTML, rechaza traversal y redirige apex de dominios personalizados a www"
  publish = true
  code = templatefile("${path.module}/files/path-rewrite.js", {
    platform_suffix = ".${var.platform_domain}"
  })
}

resource "aws_cloudfront_connection_group" "this" {
  name                = "lt-prod-cg"
  enabled             = true
  ipv6_enabled        = true
  wait_for_deployment = true
  tags                = local.common_tags
}

resource "aws_cloudfront_multitenant_distribution" "this" {
  comment             = "${local.name_prefix} multi-tenant distribution (S3 funnels + assets, OAC)"
  enabled             = true
  default_root_object = "index.html"
  http_version        = var.http_version
  tags                = local.common_tags

  origin {
    id                       = "funnels-origin"
    domain_name              = var.funnels_bucket_regional_domain_name
    origin_path              = "/sites/{{siteId}}"
    origin_access_control_id = aws_cloudfront_origin_access_control.this.id
  }

  origin {
    id                       = "assets-origin"
    domain_name              = var.assets_bucket_regional_domain_name
    origin_path              = "/sites/{{siteId}}"
    origin_access_control_id = aws_cloudfront_origin_access_control.this.id
  }

  default_cache_behavior {
    target_origin_id           = "funnels-origin"
    viewer_protocol_policy     = "redirect-to-https"
    cache_policy_id            = aws_cloudfront_cache_policy.html.id
    response_headers_policy_id = aws_cloudfront_response_headers_policy.security.id
    compress                   = true

    allowed_methods {
      items          = ["GET", "HEAD"]
      cached_methods = ["GET", "HEAD"]
    }

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.path_rewrite.arn
    }
  }

  cache_behavior {
    path_pattern               = "/assets/*"
    target_origin_id           = "assets-origin"
    viewer_protocol_policy     = "redirect-to-https"
    cache_policy_id            = aws_cloudfront_cache_policy.assets.id
    response_headers_policy_id = aws_cloudfront_response_headers_policy.security.id
    compress                   = true

    allowed_methods {
      items          = ["GET", "HEAD"]
      cached_methods = ["GET", "HEAD"]
    }

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.path_rewrite.arn
    }
  }

  custom_error_response {
    error_code            = 403
    error_caching_min_ttl = 0
    response_code         = 404
    response_page_path    = "/404.html"
  }

  custom_error_response {
    error_code            = 404
    error_caching_min_ttl = 0
    response_code         = 404
    response_page_path    = "/404.html"
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    acm_certificate_arn      = var.acm_certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }

  tenant_config {
    parameter_definition {
      name = "siteId"
      definition {
        string_schema {
          required = true
          comment  = "Identificador opaco del sitio (site_<uuid>) usado en origin_path /sites/{{siteId}}"
        }
      }
    }
  }
}
