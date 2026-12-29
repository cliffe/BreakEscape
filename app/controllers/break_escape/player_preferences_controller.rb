module BreakEscape
  class PlayerPreferencesController < ApplicationController
    before_action :set_player_preference
    before_action :authorize_preference
    before_action :set_scenario_context
    before_action :set_shell
    before_action :require_preference_object, only: :update

    helper_method :character_choice_needed?

    # GET /break_escape/configuration
    def show
      @avatar_menu = @player_preference.avatar_menu
      @back_url = back_url_for(@game_for_scenario)
    end

    # PATCH /break_escape/configuration
    def update
      Rails.logger.info "[BreakEscape] Updating preference for player: #{current_player.class.name}##{current_player.id}"
      Rails.logger.info "[BreakEscape] Params: #{player_preference_params.inspect}"

      if @player_preference.update(player_preference_params)
        Rails.logger.info "[BreakEscape] Preference updated successfully: selected_sprite=#{@player_preference.selected_sprite}, in_game_name=#{@player_preference.in_game_name}"

        respond_to do |format|
          format.html do
            flash[:notice] = 'Character configuration saved!'

            # Redirect to game if came from validation flow
            if params[:game_id].present? && @game_for_scenario&.start_screens_open?
              # EH start screens: You, then Difficulty (games#difficulty_page)
              redirect_to difficulty_page_game_path(@game_for_scenario)
            elsif params[:game_id].present?
              # the host's own address for the player's game (@game_for_scenario is only ever their own)
              redirect_to(@game_for_scenario ? game_page_path_for(@game_for_scenario) : game_path(params[:game_id]))
            elsif @shell
              redirect_to @shell[:back_url]
            else
              redirect_to configuration_path
            end
          end
          format.json do
            render json: {
              success: true,
              message: 'Character configuration saved!',
              data: {
                selected_sprite: @player_preference.selected_sprite,
                in_game_name: @player_preference.in_game_name
              }
            }
          end
        end
      else
        Rails.logger.error "[BreakEscape] Failed to update preference: #{@player_preference.errors.full_messages.join(', ')}"

        respond_to do |format|
          format.html do
            flash.now[:alert] = @player_preference.errors.full_messages.to_sentence.presence || 'Please select a character sprite.'
            @avatar_menu = @player_preference.avatar_menu
            @back_url = back_url_for(@game_for_scenario)
            render :show, status: :unprocessable_entity
          end
          format.json do
            render json: {
              success: false,
              error: @player_preference.errors.full_messages.to_sentence.presence || 'Please select a character sprite.',
              errors: @player_preference.errors.full_messages
            }, status: :unprocessable_entity
          end
        end
      end
    end

    private

    # The "select your character" prompt belongs to the pre-game redirect: it shows
    # only when the page was opened for a game and no valid choice for that game's
    # mission is saved. A valid saved choice (starter substituted by the mission's
    # first character included) means the player came here to change it, not to fix it.
    def character_choice_needed?
      return false if params[:game_id].blank?

      !(@player_preference.sprite_selected? && @player_preference.sprite_valid_for_scenario?(@scenario))
    end

    def set_player_preference
      # Signed out in the host (no current_user): same answer as any other engine page
      # (redirect for HTML, 403 for JSON) instead of building a preference with no player
      raise Pundit::NotAuthorizedError, 'sign in required' if defined?(Pundit) && current_player.nil?

      @player_preference = current_player_preference || create_default_preference
      Rails.logger.info "[BreakEscape] set_player_preference: #{@player_preference.inspect}"
    end

    def current_player_preference
      if current_player.respond_to?(:break_escape_preference)
        current_player.break_escape_preference
      elsif current_player.respond_to?(:preference)
        # Reload association to ensure fresh data
        current_player.reload.preference
      end
    end

    def create_default_preference
      if current_player.respond_to?(:ensure_break_escape_preference!)
        current_player.ensure_break_escape_preference!
        current_player.break_escape_preference
      elsif current_player.respond_to?(:ensure_preference!)
        current_player.ensure_preference!
        current_player.preference
      else
        # Fallback: create directly
        PlayerPreference.create!(player: current_player)
      end
    end

    def authorize_preference
      authorize(@player_preference) if defined?(Pundit)
    end

    # player_preference=x arrives as a String, which has no permit: answer 400, not 500
    def require_preference_object
      head :bad_request unless params[:player_preference].is_a?(ActionController::Parameters)
    end

    def player_preference_params
      params.require(:player_preference).permit(:selected_sprite, :in_game_name)
    end

    # The game being chosen for (game_id from the pre-game redirect or the
    # in-game menu): its validSprites shape the menu and what update accepts.
    # Only the player's own games count, since a scenario's validSprites make
    # characters choosable.
    # Opened from a host game shell with no game (?return_to=<shell page>): the host decides
    # how the page looks and where Back goes (BreakEscape.configuration.shell_picker).
    def set_shell
      @shell = params[:game_id].blank? ? shell_picker_for(params[:return_to]) : nil
    end

    def set_scenario_context
      @scenario = load_scenario_if_validating
      @player_preference.scenario_context = @scenario
    end

    def load_scenario_if_validating
      return nil unless params[:game_id].present?

      @game_for_scenario = Game.find_by(id: params[:game_id], player: current_player)
      # A game the player may no longer play (the host's can_play_game) lends the picker nothing
      @game_for_scenario = nil if @game_for_scenario && defined?(Pundit) && !policy(@game_for_scenario).show?
      return nil unless @game_for_scenario

      @game_for_scenario.scenario_data
    end

    # Where the picker's Back link goes when it was opened before a game starts and
    # has no other way out: the host game shell's menu, or the host's root in the
    # Hacktivity desktop app (one window, no tabs). Nil otherwise.
    def back_url_for(game)
      return @shell[:back_url] if @shell
      return nil unless params[:game_id].present?

      shell_menu = game && shell_links_for(game)[:menu_url]
      return shell_menu if shell_menu.present?

      request.user_agent.to_s.match?(%r{HacktivityApp/}) ? '/' : nil
    end
  end
end
