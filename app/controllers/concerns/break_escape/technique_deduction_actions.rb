# frozen_string_literal: true

module BreakEscape
  # EH1: GET /games/:id/technique_deductions and POST /games/:id/technique_deduction (rules in
  # Game's TechniqueDeductions). The browser sends a question id and an option id.
  module TechniqueDeductionActions
    extend ActiveSupport::Concern

    def technique_deductions
      authorize @game, :show? if defined?(Pundit)
      return render_deduction_not_owner unless @game.player == current_player

      response.headers['Cache-Control'] = 'no-store'
      result = @game.technique_deductions_view
      render json: result[:body], status: result[:status]
    end

    # POST { id, pick }. The id is read from the body: params[:id] is the game's, from the path.
    def answer_technique_deduction
      authorize @game, :show? if defined?(Pundit)
      return render_deduction_not_owner unless @game.player == current_player

      body = request.request_parameters
      result = with_game_lock do
        @game.answer_technique_deduction!(id: body['id'], pick: body['pick'])
      end
      render json: result[:body], status: result[:status]
    end

    private

    def render_deduction_not_owner
      render json: { success: false, reason: 'not_your_game', error: 'Only the player can do that.' }, status: :forbidden
    end
  end
end
