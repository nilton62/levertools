terraform {
  backend "s3" {
    bucket       = "levertools-tfstate-024902988681-us-east-2"
    key          = "levertools/production/terraform.tfstate"
    region       = "us-east-2"
    encrypt      = true
    use_lockfile = true
  }
}
