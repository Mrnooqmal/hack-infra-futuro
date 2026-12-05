locals {
  budget_currency         = "USD"
  budget_project_tag      = format("user:%s$%s", var.project_tag_key, var.project_tag)
  budget_tag_filter_value = var.filter_budget_by_project_tag ? [local.budget_project_tag] : []

  budget_notifications = concat(
    [for percentage in var.budget_actual_threshold_percentages : { type = "ACTUAL", percentage = percentage }],
    [for percentage in var.budget_forecasted_threshold_percentages : { type = "FORECASTED", percentage = percentage }],
  )
}

resource "aws_budgets_budget" "monthly_cost" {
  name         = "${var.name}-monthly-cost"
  budget_type  = "COST"
  time_unit    = "MONTHLY"
  limit_amount = tostring(var.monthly_budget_usd)
  limit_unit   = local.budget_currency

  cost_types {
    include_credit = false
    include_refund = false
  }

  dynamic "cost_filter" {
    for_each = local.budget_tag_filter_value

    content {
      name   = "TagKeyValue"
      values = [cost_filter.value]
    }
  }

  dynamic "notification" {
    for_each = local.budget_notifications

    content {
      notification_type          = notification.value.type
      threshold                  = notification.value.percentage
      threshold_type             = "PERCENTAGE"
      comparison_operator        = "GREATER_THAN"
      subscriber_email_addresses = [var.alert_email]
    }
  }
}
