# frozen_string_literal: true

module BreakEscape
  # EH1: GET and POST /games/:id/technique_hints, the player's "Show techniques that fit" switch
  # (rules in Game's TechniqueHints). Both answer { on, default_on }; 404 where the mission has no
  # `techniqueHints` setting.
  module TechniqueHintActions
    extend ActiveSupport::Concern

    def technique_hints
      authorize @game, :show? if defined?(Pundit)
      return render_hints_not_owner unless @game.player == current_player

      response.headers['Cache-Control'] = 'no-store'
      return render_no_technique_hints unless @game.technique_hints_mode

      render json: @game.technique_hints_view
    end

    # POST { on: true|false }. Only a JSON boolean is taken.
    def set_technique_hints
      authorize @game, :show? if defined?(Pundit)
      return render_hints_not_owner unless @game.player == current_player
      return render_no_technique_hints unless @game.technique_hints_mode

      on = request.request_parameters['on']
      unless on == true || on == false
        return render json: { success: false, reason: 'bad_value', error: 'Send on as true or false.' },
                      status: :unprocessable_entity
      end

      with_game_lock { @game.set_technique_hints!(on) }
      render json: @game.technique_hints_view
    end

    private

    def render_no_technique_hints
      render json: { success: false, reason: 'no_setting', error: 'This mission has no such setting.' }, status: :not_found
    end

    def render_hints_not_owner
      render json: { success: false, reason: 'not_your_game', error: 'Only the player can do that.' }, status: :forbidden
    end
  end
end
