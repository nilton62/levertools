output "instance_id" {
  value = aws_instance.backend.id
}

output "instance_public_ip" {
  value = aws_eip.backend.public_ip
}

output "instance_public_dns" {
  value = aws_instance.backend.public_dns
}

output "elastic_ip_allocation_id" {
  value = aws_eip.backend.id
}

output "security_group_id" {
  value = aws_security_group.backend.id
}

output "key_name" {
  value = aws_key_pair.backend.key_name
}

output "iam_role_arn" {
  value = aws_iam_role.backend.arn
}

output "iam_instance_profile_name" {
  value = aws_iam_instance_profile.backend.name
}

output "data_volume_id" {
  value = aws_ebs_volume.data.id
}

output "ssh_command" {
  value = "ssh -i ~/.ssh/levertools-prod ec2-user@${aws_eip.backend.public_ip}"
}
