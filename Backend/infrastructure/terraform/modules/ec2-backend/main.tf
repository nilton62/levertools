data "aws_caller_identity" "current" {}

data "aws_vpc" "default" {
  default = true
}

data "aws_subnet" "selected" {
  vpc_id            = data.aws_vpc.default.id
  availability_zone = var.availability_zone
  default_for_az    = true
}

data "aws_ami" "amazon_linux" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-x86_64"]
  }

  filter {
    name   = "architecture"
    values = ["x86_64"]
  }

  filter {
    name   = "root-device-type"
    values = ["ebs"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
}

locals {
  name_prefix = "${var.project}-${var.environment}"
  role_name   = "levertools-backend-role"
}

resource "aws_key_pair" "backend" {
  key_name   = var.key_name
  public_key = file(pathexpand(var.ssh_public_key_path))
  tags       = merge(var.tags, { Name = var.key_name })
}

resource "aws_security_group" "backend" {
  name        = var.security_group_name
  description = "Levertools backend EC2: HTTP/HTTPS publicos y SSH restringido"
  vpc_id      = data.aws_vpc.default.id

  ingress {
    description      = "HTTP para ACME/redirect"
    from_port        = 80
    to_port          = 80
    protocol         = "tcp"
    cidr_blocks      = ["0.0.0.0/0"]
    ipv6_cidr_blocks = ["::/0"]
  }

  ingress {
    description      = "HTTPS API"
    from_port        = 443
    to_port          = 443
    protocol         = "tcp"
    cidr_blocks      = ["0.0.0.0/0"]
    ipv6_cidr_blocks = ["::/0"]
  }

  ingress {
    description = "SSH administracion"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = [var.admin_cidr]
  }

  egress {
    description      = "Salida necesaria (Docker, AWS APIs, DNS)"
    from_port        = 0
    to_port          = 0
    protocol         = "-1"
    cidr_blocks      = ["0.0.0.0/0"]
    ipv6_cidr_blocks = ["::/0"]
  }

  tags = merge(var.tags, { Name = var.security_group_name })
}

data "aws_iam_policy_document" "ec2_assume_role" {
  statement {
    effect = "Allow"

    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }

    actions = ["sts:AssumeRole"]
  }
}

resource "aws_iam_role" "backend" {
  name                 = local.role_name
  description          = "Rol de instancia del backend Levertools (S3 sites, CloudFront tenants, ACM)"
  assume_role_policy   = data.aws_iam_policy_document.ec2_assume_role.json
  max_session_duration = 3600
  tags                 = merge(var.tags, { Name = local.role_name })
}

data "aws_iam_policy_document" "backend" {
  statement {
    sid    = "ContentBucketObjects"
    effect = "Allow"
    actions = [
      "s3:GetObject",
      "s3:PutObject",
      "s3:DeleteObject",
    ]
    resources = [
      "arn:aws:s3:::${var.funnels_bucket_name}/sites/*",
      "arn:aws:s3:::${var.assets_bucket_name}/sites/*",
    ]
  }

  statement {
    sid     = "ContentBucketList"
    effect  = "Allow"
    actions = ["s3:ListBucket"]
    resources = [
      "arn:aws:s3:::${var.funnels_bucket_name}",
      "arn:aws:s3:::${var.assets_bucket_name}",
    ]
    condition {
      test     = "StringLike"
      variable = "s3:prefix"
      values   = ["sites/*"]
    }
  }

  statement {
    sid    = "CloudFrontTenantsAndInvalidations"
    effect = "Allow"
    actions = [
      "cloudfront:CreateDistributionTenant",
      "cloudfront:GetDistributionTenant",
      "cloudfront:UpdateDistributionTenant",
      "cloudfront:DeleteDistributionTenant",
      "cloudfront:ListDistributionTenants",
      "cloudfront:GetConnectionGroup",
      "cloudfront:ListConnectionGroups",
      "cloudfront:CreateInvalidationForDistributionTenant",
      "cloudfront:GetInvalidationForDistributionTenant",
      "cloudfront:ListInvalidationsForDistributionTenant",
    ]
    resources = ["*"]
  }

  statement {
    sid       = "AcmRequestCertificate"
    effect    = "Allow"
    actions   = ["acm:RequestCertificate"]
    resources = ["*"]
  }

  statement {
    sid    = "AcmCertificateLifecycle"
    effect = "Allow"
    actions = [
      "acm:DescribeCertificate",
      "acm:DeleteCertificate",
    ]
    resources = [
      "arn:aws:acm:us-east-1:${data.aws_caller_identity.current.account_id}:certificate/*",
    ]
  }
}

resource "aws_iam_role_policy" "backend" {
  name   = "levertools-backend-policy"
  role   = aws_iam_role.backend.id
  policy = data.aws_iam_policy_document.backend.json
}

resource "aws_iam_instance_profile" "backend" {
  name = local.role_name
  role = aws_iam_role.backend.name
  tags = merge(var.tags, { Name = local.role_name })
}

resource "aws_ebs_volume" "data" {
  availability_zone = data.aws_subnet.selected.availability_zone
  size              = var.data_volume_size
  type              = "gp3"
  encrypted         = true
  tags              = merge(var.tags, { Name = "lt-prod-backend-data" })
}

resource "aws_instance" "backend" {
  ami                         = data.aws_ami.amazon_linux.id
  instance_type               = var.instance_type
  subnet_id                   = data.aws_subnet.selected.id
  vpc_security_group_ids      = [aws_security_group.backend.id]
  key_name                    = aws_key_pair.backend.key_name
  iam_instance_profile        = aws_iam_instance_profile.backend.name
  associate_public_ip_address = true
  monitoring                  = true

  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 2
    instance_metadata_tags      = "enabled"
  }

  root_block_device {
    volume_size = var.root_volume_size
    volume_type = "gp3"
    encrypted   = true
  }

  user_data = templatefile("${path.module}/user_data.sh", {
    data_volume_id = replace(aws_ebs_volume.data.id, "-", "")
  })

  tags = merge(var.tags, { Name = var.instance_name })

  depends_on = [aws_iam_instance_profile.backend]
}

resource "aws_volume_attachment" "data" {
  device_name = "/dev/sdf"
  volume_id   = aws_ebs_volume.data.id
  instance_id = aws_instance.backend.id
}

resource "aws_eip" "backend" {
  domain   = "vpc"
  instance = aws_instance.backend.id
  tags     = merge(var.tags, { Name = "lt-prod-backend-eip" })
}
