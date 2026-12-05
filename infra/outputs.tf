output "site_url" {
  value = module.edge.site_url
}

output "api_endpoint" {
  value = module.compute.api_endpoint
}

output "web_bucket_name" {
  value = module.edge.web_bucket_name
}

output "distribution_id" {
  value = module.edge.distribution_id
}

output "artifacts_bucket_name" {
  value = module.data.artifacts_bucket_name
}

output "secret_parameter_names" {
  value = module.data.secret_parameter_names
}
