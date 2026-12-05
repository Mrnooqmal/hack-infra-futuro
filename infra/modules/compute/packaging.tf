data "archive_file" "api_placeholder" {
  count = local.api_uses_placeholder ? 1 : 0

  type             = "zip"
  source_file      = "${path.module}/placeholders/api/index.mjs"
  output_path      = "${path.module}/.build/api-placeholder.zip"
  output_file_mode = "0644"
}

data "archive_file" "worker_placeholder" {
  count = local.worker_uses_placeholder ? 1 : 0

  type             = "zip"
  source_file      = "${path.module}/placeholders/worker/index.mjs"
  output_path      = "${path.module}/.build/worker-placeholder.zip"
  output_file_mode = "0644"
}

locals {
  api_package = (
    local.api_uses_placeholder
    ? {
      path    = data.archive_file.api_placeholder[0].output_path
      hash    = data.archive_file.api_placeholder[0].output_base64sha256
      handler = local.placeholder_handler
    }
    : {
      path    = var.api_package_path
      hash    = filebase64sha256(var.api_package_path)
      handler = var.api_handler
    }
  )

  worker_package = (
    local.worker_uses_placeholder
    ? {
      path    = data.archive_file.worker_placeholder[0].output_path
      hash    = data.archive_file.worker_placeholder[0].output_base64sha256
      handler = local.placeholder_handler
    }
    : {
      path    = var.worker_package_path
      hash    = filebase64sha256(var.worker_package_path)
      handler = var.worker_handler
    }
  )
}
